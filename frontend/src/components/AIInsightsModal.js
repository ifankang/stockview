import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, TrendingUp, BarChart3, Calendar, Users, Lightbulb } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AIInsightsModal = ({ open, onClose, stock }) => {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open && stock) {
      fetchAIInsights();
    }
  }, [open, stock]);

  const fetchAIInsights = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const payload = {
        ticker: stock.name || stock.ticker || 'Unknown',
        stock_data: stock,
        analysis_types: ['macro', 'fundamental', 'coming_up', 'sector_peer', 'key_takeaway'],
      };

      const response = await axios.post(`${API}/screener/ai-insights`, payload);
      setInsights(response.data.insights);
    } catch (error) {
      console.error('Error fetching AI insights:', error);
      setError(error.response?.data?.detail || 'Failed to generate AI insights');
    } finally {
      setLoading(false);
    }
  };

  const insightIcons = {
    macro: <TrendingUp className="w-5 h-5" />,
    fundamental: <BarChart3 className="w-5 h-5" />,
    coming_up: <Calendar className="w-5 h-5" />,
    sector_peer: <Users className="w-5 h-5" />,
    key_takeaway: <Lightbulb className="w-5 h-5" />,
  };

  const insightTitles = {
    macro: 'Macro Analysis',
    fundamental: 'Fundamental Analysis',
    coming_up: 'Coming Up',
    sector_peer: 'Sector & Peer Comparison',
    key_takeaway: 'Key Takeaways',
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] bg-slate-800 border-slate-700 text-white" data-testid="ai-insights-modal">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-400" />
            AI Insights: {stock?.name || stock?.ticker || 'Stock'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            AI-powered analysis powered by GPT-5.2
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[70vh] pr-4">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
              <span className="ml-3 text-slate-300">Generating insights...</span>
            </div>
          )}

          {error && (
            <div className="bg-red-900/20 border border-red-700 rounded-lg p-4 text-red-300">
              {error}
            </div>
          )}

          {insights && !loading && (
            <Tabs defaultValue="macro" className="w-full">
              <TabsList className="bg-slate-700 mb-4 flex-wrap h-auto">
                {Object.keys(insights).map((key) => (
                  <TabsTrigger key={key} value={key} className="capitalize">
                    {insightTitles[key] || key}
                  </TabsTrigger>
                ))}
              </TabsList>

              {Object.entries(insights).map(([key, content]) => (
                <TabsContent key={key} value={key}>
                  <Card className="bg-slate-700 border-slate-600">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-white">
                        {insightIcons[key]}
                        {insightTitles[key] || key}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {content}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </ScrollArea>

        <div className="flex justify-end gap-2 mt-4">
          <Button
            onClick={fetchAIInsights}
            disabled={loading}
            variant="outline"
            className="border-slate-600 text-white hover:bg-slate-700"
            data-testid="regenerate-insights-button"
          >
            Regenerate
          </Button>
          <Button
            onClick={onClose}
            variant="outline"
            className="border-slate-600 text-white hover:bg-slate-700"
            data-testid="close-insights-button"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AIInsightsModal;