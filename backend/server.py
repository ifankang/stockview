from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
from tradingview_screener import Query as TVQuery, Column
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio
import json


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ===== MODELS =====
class StockFilter(BaseModel):
    column: str
    operator: str  # "greater", "less", "equal", "in_range", "crosses", "above", "below"
    value: Any
    value2: Optional[Any] = None  # For range filters

class ScreenerRequest(BaseModel):
    market: str = "IDX"  # Default to Indonesian Stock Exchange
    columns: List[str] = []
    filters: List[StockFilter] = []
    sort_by: Optional[str] = None
    sort_order: str = "desc"
    limit: int = 50

class CustomColumn(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    formula: str
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CustomColumnCreate(BaseModel):
    name: str
    formula: str
    description: Optional[str] = None

class AIInsightRequest(BaseModel):
    ticker: str
    stock_data: Dict[str, Any]
    analysis_types: List[str] = ["macro", "fundamental", "coming_up", "sector_peer", "key_takeaway"]

class CompareRatiosRequest(BaseModel):
    ticker: str
    ratios: List[str]


# ===== UTILITY FUNCTIONS =====
def get_column_mapping():
    """Map user-friendly names to TradingView column names"""
    return {
        # Basic Info
        "name": Column.NAME,
        "ticker": Column.NAME,
        "exchange": Column.EXCHANGE,
        "close": Column.CLOSE,
        "change": Column.CHANGE,
        "volume": Column.VOLUME,
        "market_cap": Column.MARKET_CAP_BASIC,
        
        # Fair Value Metrics
        "price_earnings_ttm": Column.PRICE_EARNINGS_TTM,
        "price_book_fq": Column.PRICE_BOOK_FQ,
        "price_sales_ttm": Column.PRICE_SALES_TTM,
        "price_free_cash_flow_ttm": Column.PRICE_FREE_CASH_FLOW_TTM,
        "enterprise_value_ebitda_ttm": Column.ENTERPRISE_VALUE_EBITDA_TTM,
        "dividend_yield_recent": Column.DIVIDEND_YIELD_RECENT,
        
        # Trend Indicators
        "relative_strength_index": Column.RELATIVE_STRENGTH_INDEX,
        "stochastic_k": Column.STOCH_K,
        "stochastic_d": Column.STOCH_D,
        "macd": Column.MACD_MACD,
        "average_true_range": Column.AVERAGE_TRUE_RANGE,
        "change_from_open": Column.CHANGE_FROM_OPEN,
        "gap": Column.GAP,
        
        # Volume/Order Flow
        "volume_change": Column.VOLUME,
        "relative_volume_10d_calc": Column.RELATIVE_VOLUME_10D_CALC,
        
        # Risk Metrics
        "volatility_d": Column.VOLATILITY_D,
        "volatility_w": Column.VOLATILITY_W,
        "volatility_m": Column.VOLATILITY_M,
        "beta_1_year": Column.BETA_1_YEAR,
        "debt_to_equity": Column.DEBT_TO_EQUITY,
        "current_ratio": Column.CURRENT_RATIO,
        
        # Health/Financial Metrics
        "return_on_equity": Column.RETURN_ON_EQUITY,
        "return_on_assets": Column.RETURN_ON_ASSETS,
        "return_on_invested_capital": Column.RETURN_ON_INVESTED_CAPITAL,
        "gross_margin": Column.GROSS_MARGIN,
        "operating_margin": Column.OPERATING_MARGIN,
        "net_margin": Column.NET_MARGIN,
        
        # Future/Growth Metrics
        "earnings_per_share_diluted_growth_ttm_yoy": Column.EARNINGS_PER_SHARE_DILUTED_GROWTH_TTM_YOY,
        "revenue_growth_ttm_yoy": Column.TOTAL_REVENUE_GROWTH_TTM_YOY,
        "earnings_estimate": Column.EARNINGS_ESTIMATE,
        "revenue_estimate": Column.REVENUE_ESTIMATE,
    }

def get_available_exchanges():
    """Get list of available stock exchanges"""
    return {
        "IDX": "Indonesia Stock Exchange",
        "NYSE": "New York Stock Exchange",
        "NASDAQ": "NASDAQ",
        "LSE": "London Stock Exchange",
        "JPX": "Japan Exchange Group",
        "SSE": "Shanghai Stock Exchange",
        "HKEX": "Hong Kong Stock Exchange",
        "BSE": "Bombay Stock Exchange",
        "NSE": "National Stock Exchange of India",
        "ASX": "Australian Securities Exchange",
        "TSX": "Toronto Stock Exchange",
        "BMV": "Mexican Stock Exchange",
        "B3": "B3 - Brasil Bolsa Balcão",
        "MOEX": "Moscow Exchange",
        "KRX": "Korea Exchange",
        "TWSE": "Taiwan Stock Exchange",
        "SET": "Stock Exchange of Thailand",
        "SGX": "Singapore Exchange",
        "KLSE": "Bursa Malaysia",
    }

def apply_filter(query: TVQuery, filter_data: StockFilter) -> TVQuery:
    """Apply a filter to the TradingView query"""
    column_map = get_column_mapping()
    column = column_map.get(filter_data.column, filter_data.column)
    
    if filter_data.operator == "greater":
        query.select(column).where(column > filter_data.value)
    elif filter_data.operator == "less":
        query.select(column).where(column < filter_data.value)
    elif filter_data.operator == "equal":
        query.select(column).where(column == filter_data.value)
    elif filter_data.operator == "in_range":
        query.select(column).where(column.between(filter_data.value, filter_data.value2))
    elif filter_data.operator == "above":
        query.select(column).where(column.above(filter_data.value))
    elif filter_data.operator == "below":
        query.select(column).where(column.below(filter_data.value))
    
    return query


async def generate_ai_insights(ticker: str, stock_data: Dict[str, Any], analysis_types: List[str]) -> Dict[str, str]:
    """Generate AI insights using Emergent LLM"""
    
    llm_key = os.environ.get('EMERGENT_LLM_KEY')
    
    # Prepare stock data summary
    data_summary = json.dumps(stock_data, indent=2)
    
    insights = {}
    
    for analysis_type in analysis_types:
        try:
            # Create different prompts for each analysis type
            prompts = {
                "macro": f"""Analyze the macro-economic context for {ticker}:
Stock Data: {data_summary}

Provide a brief macro analysis covering:
- Current economic environment impact
- Interest rate implications
- Currency effects (if international)
- Market sentiment
Keep it concise (3-4 sentences).""",

                "fundamental": f"""Provide fundamental analysis for {ticker}:
Stock Data: {data_summary}

Analyze:
- Valuation metrics (P/E, P/B, etc.)
- Profitability ratios
- Financial health
- Competitive position
Keep it concise (4-5 sentences).""",

                "coming_up": f"""What's coming up for {ticker}?
Stock Data: {data_summary}

Discuss:
- Expected earnings/revenue trends
- Upcoming catalysts
- Industry trends
- Growth prospects
Keep it concise (3-4 sentences).""",

                "sector_peer": f"""Compare {ticker} with sector peers:
Stock Data: {data_summary}

Analyze:
- Sector positioning
- Relative valuation
- Competitive advantages
- Market share trends
Keep it concise (3-4 sentences).""",

                "key_takeaway": f"""Provide key takeaways for {ticker}:
Stock Data: {data_summary}

Summarize:
- Investment thesis (bull case)
- Main risks (bear case)
- Overall recommendation
- Key levels to watch
Keep it concise (4-5 bullet points)."""
            }
            
            chat = LlmChat(
                api_key=llm_key,
                session_id=f"stock_analysis_{ticker}_{analysis_type}",
                system_message="You are a professional financial analyst providing clear, actionable stock analysis."
            ).with_model("openai", "gpt-5.2")
            
            user_message = UserMessage(text=prompts[analysis_type])
            response = await chat.send_message(user_message)
            
            insights[analysis_type] = response
            
            # Small delay to avoid rate limits
            await asyncio.sleep(0.5)
            
        except Exception as e:
            logger.error(f"Error generating {analysis_type} insight: {str(e)}")
            insights[analysis_type] = f"Error generating insight: {str(e)}"
    
    return insights


# ===== API ROUTES =====

@api_router.get("/")
async def root():
    return {"message": "Stock Screener API - Ready"}

@api_router.get("/exchanges")
async def get_exchanges():
    """Get list of available stock exchanges"""
    exchanges = get_available_exchanges()
    return {"exchanges": exchanges}

@api_router.get("/columns")
async def get_available_columns():
    """Get list of available columns/metrics"""
    column_map = get_column_mapping()
    
    categorized = {
        "basic": ["name", "ticker", "exchange", "close", "change", "volume", "market_cap"],
        "fair_value": [
            "price_earnings_ttm", "price_book_fq", "price_sales_ttm",
            "price_free_cash_flow_ttm", "enterprise_value_ebitda_ttm", "dividend_yield_recent"
        ],
        "trend": [
            "relative_strength_index", "stochastic_k", "stochastic_d",
            "macd", "average_true_range", "change_from_open", "gap"
        ],
        "orderflow": ["volume", "volume_change", "relative_volume_10d_calc"],
        "risk": [
            "volatility_d", "volatility_w", "volatility_m",
            "beta_1_year", "debt_to_equity", "current_ratio"
        ],
        "health": [
            "return_on_equity", "return_on_assets", "return_on_invested_capital",
            "gross_margin", "operating_margin", "net_margin"
        ],
        "future": [
            "earnings_per_share_diluted_growth_ttm_yoy", "revenue_growth_ttm_yoy",
            "earnings_estimate", "revenue_estimate"
        ]
    }
    
    return {
        "columns": list(column_map.keys()),
        "categorized": categorized
    }

@api_router.post("/screener")
async def screen_stocks(request: ScreenerRequest):
    """Main screener endpoint with filters"""
    try:
        # Initialize query
        query = TVQuery()
        
        # Set market/exchange
        query = query.set_markets(request.market)
        
        # Add columns
        column_map = get_column_mapping()
        if request.columns:
            for col_name in request.columns:
                col = column_map.get(col_name, col_name)
                query = query.select(col)
        else:
            # Default columns
            query = query.select(
                Column.NAME, Column.CLOSE, Column.CHANGE,
                Column.VOLUME, Column.MARKET_CAP_BASIC
            )
        
        # Apply filters
        for filter_item in request.filters:
            query = apply_filter(query, filter_item)
        
        # Apply sorting
        if request.sort_by:
            sort_col = column_map.get(request.sort_by, request.sort_by)
            query = query.order_by(sort_col, ascending=(request.sort_order == "asc"))
        
        # Set limit
        query = query.limit(request.limit)
        
        # Get results
        result = query.get_scanner_data()
        
        # Convert to list of dicts
        stocks = []
        if hasattr(result, 'to_dict'):
            stocks = result.to_dict('records')
        elif isinstance(result, list):
            stocks = result
        
        return {
            "success": True,
            "count": len(stocks),
            "data": stocks,
            "market": request.market
        }
        
    except Exception as e:
        logger.error(f"Screener error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/screener/ai-insights")
async def get_ai_insights(request: AIInsightRequest):
    """Generate AI insights for a stock"""
    try:
        insights = await generate_ai_insights(
            request.ticker,
            request.stock_data,
            request.analysis_types
        )
        
        # Store in database
        insight_doc = {
            "id": str(uuid.uuid4()),
            "ticker": request.ticker,
            "insights": insights,
            "stock_data": request.stock_data,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.ai_insights.insert_one(insight_doc)
        
        return {
            "success": True,
            "ticker": request.ticker,
            "insights": insights
        }
        
    except Exception as e:
        logger.error(f"AI insights error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/screener/ai-insights/{ticker}")
async def get_stored_insights(ticker: str):
    """Get stored AI insights for a ticker"""
    try:
        insights = await db.ai_insights.find(
            {"ticker": ticker},
            {"_id": 0}
        ).sort("created_at", -1).limit(10).to_list(10)
        
        return {
            "success": True,
            "ticker": ticker,
            "count": len(insights),
            "insights": insights
        }
        
    except Exception as e:
        logger.error(f"Error fetching insights: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/custom-columns")
async def create_custom_column(column: CustomColumnCreate):
    """Create a custom column/parameter"""
    try:
        custom_col = CustomColumn(**column.model_dump())
        
        doc = custom_col.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        
        await db.custom_columns.insert_one(doc)
        
        return {
            "success": True,
            "column": custom_col
        }
        
    except Exception as e:
        logger.error(f"Error creating custom column: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/custom-columns")
async def get_custom_columns():
    """Get all custom columns"""
    try:
        columns = await db.custom_columns.find({}, {"_id": 0}).to_list(100)
        
        return {
            "success": True,
            "count": len(columns),
            "columns": columns
        }
        
    except Exception as e:
        logger.error(f"Error fetching custom columns: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/custom-columns/{column_id}")
async def delete_custom_column(column_id: str):
    """Delete a custom column"""
    try:
        result = await db.custom_columns.delete_one({"id": column_id})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Column not found")
        
        return {
            "success": True,
            "message": "Column deleted"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting custom column: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/compare-ratios")
async def compare_ratios(request: CompareRatiosRequest):
    """Compare multiple ratios for a stock"""
    try:
        # Get stock data with requested ratios
        query = TVQuery().set_markets("*")
        
        column_map = get_column_mapping()
        query = query.select(Column.NAME)
        
        for ratio in request.ratios:
            col = column_map.get(ratio, ratio)
            query = query.select(col)
        
        # Filter by ticker
        query = query.where(Column.NAME == request.ticker)
        
        result = query.get_scanner_data()
        
        if hasattr(result, 'to_dict'):
            data = result.to_dict('records')
        else:
            data = result
        
        return {
            "success": True,
            "ticker": request.ticker,
            "ratios": request.ratios,
            "data": data[0] if data else {}
        }
        
    except Exception as e:
        logger.error(f"Error comparing ratios: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
