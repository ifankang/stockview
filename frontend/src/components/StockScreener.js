import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, TrendingUp, Filter, Sparkles, Plus, RefreshCw, BarChart3 } from 'lucide-react';
import DataTable from './DataTable';
import FilterPanel from './FilterPanel';
import AIInsightsModal from './AIInsightsModal';
import CustomColumnModal from './CustomColumnModal';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StockScreener = () => {
  const [exchanges, setExchanges] = useState({});
  const [selectedExchange, setSelectedExchange] = useState('indonesia');
  const [availableColumns, setAvailableColumns] = useState({});
  const [selectedColumns, setSelectedColumns] = useState(['name', 'close', 'change', 'volume', 'market_cap']);
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState([]);
  const [sortConfig, setSortConfig] = useState({ column: null, order: 'desc' });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [showAIModal, setShowAIModal] = useState(false);
  const [showCustomColumnModal, setShowCustomColumnModal] = useState(false);
  const [customColumns, setCustomColumns] = useState([]);
  const { toast } = useToast();

  useEffect(() => {
    fetchExchanges();
    fetchAvailableColumns();
    fetchCustomColumns();
  }, []);

  useEffect(() => {
    if (selectedExchange) {
      fetchStocks();
    }
  }, [selectedExchange]);

  const fetchExchanges = async () => {
    try {
      const response = await axios.get(`${API}/exchanges`);
      setExchanges(response.data.exchanges);
    } catch (error) {
      console.error('Error fetching exchanges:', error);
      toast({
        title: 'Error',
        description: 'Failed to load exchanges',
        variant: 'destructive',
      });
    }
  };

  const fetchAvailableColumns = async () => {
    try {
      const response = await axios.get(`${API}/columns`);
      setAvailableColumns(response.data.categorized);
    } catch (error) {
      console.error('Error fetching columns:', error);
    }
  };

  const fetchCustomColumns = async () => {
    try {
      const response = await axios.get(`${API}/custom-columns`);
      setCustomColumns(response.data.columns || []);
    } catch (error) {
      console.error('Error fetching custom columns:', error);
    }
  };

  const fetchStocks = async () => {
    setLoading(true);
    try {
      const payload = {
        market: selectedExchange,
        columns: selectedColumns,
        filters: filters,
        sort_by: sortConfig.column,
        sort_order: sortConfig.order,
        limit: 100,
      };

      const response = await axios.post(`${API}/screener`, payload);
      setStocks(response.data.data || []);
      
      toast({
        title: 'Success',
        description: `Loaded ${response.data.count} stocks from ${selectedExchange}`,
      });
    } catch (error) {
      console.error('Error fetching stocks:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.detail || 'Failed to load stocks',
        variant: 'destructive',
      });
      setStocks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddFilter = (filter) => {
    setFilters([...filters, filter]);
  };

  const handleRemoveFilter = (index) => {
    setFilters(filters.filter((_, i) => i !== index));
  };

  const handleSort = (column) => {
    const newOrder = sortConfig.column === column && sortConfig.order === 'desc' ? 'asc' : 'desc';
    setSortConfig({ column, order: newOrder });
  };

  const handleAIInsights = (stock) => {
    setSelectedStock(stock);
    setShowAIModal(true);
  };

  const handleColumnToggle = (column) => {
    if (selectedColumns.includes(column)) {
      setSelectedColumns(selectedColumns.filter(c => c !== column));
    } else {
      setSelectedColumns([...selectedColumns, column]);
    }
  };

  const allColumns = useMemo(() => {
    return Object.values(availableColumns).flat();
  }, [availableColumns]);

  return (
    <div className="min-h-screen p-4 md:p-8" data-testid="stock-screener-container">
      <Toaster />
      
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-white flex items-center gap-3" data-testid="screener-title">
              <TrendingUp className="w-10 h-10 text-blue-400" />
              Global Stock Screener
            </h1>
            <p className="text-slate-400 mt-2">Powered by TradingView Data & AI Insights</p>
          </div>
          <Badge variant="secondary" className="text-lg px-4 py-2">
            {stocks.length} Stocks
          </Badge>
        </div>

        {/* Controls */}
        <Card className="bg-slate-800 border-slate-700">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Exchange Selector */}
              <div data-testid="exchange-selector">
                <Label className="text-white mb-2 block">Exchange</Label>
                <Select value={selectedExchange} onValueChange={setSelectedExchange}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue placeholder="Select exchange" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600 text-white">
                    {Object.entries(exchanges).map(([code, name]) => (
                      <SelectItem key={code} value={code}>{code} - {name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Action Buttons */}
              <div className="flex items-end gap-2 md:col-span-3">
                <Button
                  onClick={fetchStocks}
                  disabled={loading}
                  className="bg-blue-600 hover:bg-blue-700"
                  data-testid="refresh-button"
                >
                  {loading ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading...</>
                  ) : (
                    <><RefreshCw className="mr-2 h-4 w-4" /> Refresh Data</>
                  )}
                </Button>
                
                <Button
                  onClick={() => setShowFilters(!showFilters)}
                  variant="outline"
                  className="border-slate-600 text-white hover:bg-slate-700"
                  data-testid="toggle-filters-button"
                >
                  <Filter className="mr-2 h-4 w-4" />
                  Filters ({filters.length})
                </Button>

                <Button
                  onClick={() => setShowCustomColumnModal(true)}
                  variant="outline"
                  className="border-slate-600 text-white hover:bg-slate-700"
                  data-testid="add-custom-column-button"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Custom Column
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="max-w-7xl mx-auto mb-6">
          <FilterPanel
            availableColumns={allColumns}
            filters={filters}
            onAddFilter={handleAddFilter}
            onRemoveFilter={handleRemoveFilter}
          />
        </div>
      )}

      {/* Column Management */}
      <div className="max-w-7xl mx-auto mb-6">
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Manage Columns
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="fair_value" className="w-full">
              <TabsList className="bg-slate-700 mb-4 flex-wrap h-auto">
                {Object.keys(availableColumns).map((category) => (
                  <TabsTrigger key={category} value={category} className="capitalize">
                    {category.replace('_', ' ')}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {Object.entries(availableColumns).map(([category, columns]) => (
                <TabsContent key={category} value={category}>
                  <div className="flex flex-wrap gap-2">
                    {columns.map((col) => (
                      <Badge
                        key={col}
                        variant={selectedColumns.includes(col) ? 'default' : 'outline'}
                        className={`cursor-pointer ${
                          selectedColumns.includes(col)
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'hover:bg-slate-700'
                        }`}
                        onClick={() => handleColumnToggle(col)}
                        data-testid={`column-badge-${col}`}
                      >
                        {col.replace(/_/g, ' ')}
                      </Badge>
                    ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Data Table */}
      <div className="max-w-7xl mx-auto">
        <DataTable
          data={stocks}
          columns={selectedColumns}
          onSort={handleSort}
          sortConfig={sortConfig}
          onAIInsights={handleAIInsights}
          loading={loading}
        />
      </div>

      {/* AI Insights Modal */}
      <AIInsightsModal
        open={showAIModal}
        onClose={() => setShowAIModal(false)}
        stock={selectedStock}
      />

      {/* Custom Column Modal */}
      <CustomColumnModal
        open={showCustomColumnModal}
        onClose={() => setShowCustomColumnModal(false)}
        onColumnCreated={() => {
          fetchCustomColumns();
          toast({
            title: 'Success',
            description: 'Custom column created successfully',
          });
        }}
        availableColumns={allColumns}
      />
    </div>
  );
};

export default StockScreener;