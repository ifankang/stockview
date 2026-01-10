import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowUpDown, Sparkles, TrendingUp, TrendingDown } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

const DataTable = ({ data, columns, onSort, sortConfig, onAIInsights, loading }) => {
  const formatValue = (value, column) => {
    if (value === null || value === undefined) return 'N/A';
    
    if (typeof value === 'number') {
      if (column.includes('change') || column.includes('growth')) {
        return `${value.toFixed(2)}%`;
      }
      if (column.includes('volume') || column.includes('market_cap')) {
        return value.toLocaleString();
      }
      return value.toFixed(2);
    }
    
    return value;
  };

  const getCellColor = (value, column) => {
    if (typeof value !== 'number') return '';
    
    if (column.includes('change') || column.includes('growth')) {
      return value > 0 ? 'text-green-400' : value < 0 ? 'text-red-400' : '';
    }
    
    return '';
  };

  const getChangeIcon = (value) => {
    if (typeof value !== 'number') return null;
    if (value > 0) return <TrendingUp className="w-4 h-4 inline ml-1" />;
    if (value < 0) return <TrendingDown className="w-4 h-4 inline ml-1" />;
    return null;
  };

  if (loading) {
    return (
      <Card className="bg-slate-800 border-slate-700">
        <CardContent className="p-12 text-center">
          <div className="text-slate-400">Loading stocks...</div>
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card className="bg-slate-800 border-slate-700">
        <CardContent className="p-12 text-center">
          <div className="text-slate-400">No stocks found. Try adjusting your filters or refresh the data.</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-800 border-slate-700" data-testid="data-table">
      <CardContent className="p-0">
        <ScrollArea className="h-[600px]">
          <Table>
            <TableHeader className="sticky top-0 bg-slate-800 z-10">
              <TableRow className="border-slate-700 hover:bg-slate-700">
                {columns.map((column) => (
                  <TableHead
                    key={column}
                    className="text-slate-300 cursor-pointer hover:text-white"
                    onClick={() => onSort(column)}
                    data-testid={`column-header-${column}`}
                  >
                    <div className="flex items-center gap-2">
                      {column.replace(/_/g, ' ').toUpperCase()}
                      <ArrowUpDown className="w-4 h-4" />
                    </div>
                  </TableHead>
                ))}
                <TableHead className="text-slate-300">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row, idx) => (
                <TableRow
                  key={idx}
                  className="border-slate-700 hover:bg-slate-700 transition-colors"
                  data-testid={`table-row-${idx}`}
                >
                  {columns.map((column) => (
                    <TableCell
                      key={column}
                      className={`text-slate-200 ${getCellColor(row[column], column)}`}
                      data-testid={`cell-${column}-${idx}`}
                    >
                      <span className="font-medium">
                        {formatValue(row[column], column)}
                        {column.includes('change') && getChangeIcon(row[column])}
                      </span>
                    </TableCell>
                  ))}
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-blue-600 text-blue-400 hover:bg-blue-600 hover:text-white"
                      onClick={() => onAIInsights(row)}
                      data-testid={`ai-insights-button-${idx}`}
                    >
                      <Sparkles className="w-4 h-4 mr-1" />
                      AI Insights
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default DataTable;