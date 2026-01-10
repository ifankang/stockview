import React, { useState } from 'react';
import axios from 'axios';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Plus } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const CustomColumnModal = ({ open, onClose, onColumnCreated, availableColumns }) => {
  const [formData, setFormData] = useState({
    name: '',
    formula: '',
    description: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await axios.post(`${API}/custom-columns`, formData);
      
      setFormData({ name: '', formula: '', description: '' });
      onColumnCreated();
      onClose();
    } catch (error) {
      console.error('Error creating custom column:', error);
      setError(error.response?.data?.detail || 'Failed to create custom column');
    } finally {
      setLoading(false);
    }
  };

  const addColumnToFormula = (column) => {
    setFormData({
      ...formData,
      formula: formData.formula + ` {${column}} `,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-slate-800 border-slate-700 text-white" data-testid="custom-column-modal">
        <DialogHeader>
          <DialogTitle className="text-2xl">Create Custom Column</DialogTitle>
          <DialogDescription className="text-slate-400">
            Build custom ratios and parameters using TradingView metrics
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-white mb-2 block">Column Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Custom PE Ratio"
              className="bg-slate-700 border-slate-600 text-white"
              required
              data-testid="custom-column-name-input"
            />
          </div>

          <div>
            <Label className="text-white mb-2 block">Formula</Label>
            <Textarea
              value={formData.formula}
              onChange={(e) => setFormData({ ...formData, formula: e.target.value })}
              placeholder="e.g., {price_earnings_ttm} * 2 + {dividend_yield_recent}"
              className="bg-slate-700 border-slate-600 text-white min-h-[100px]"
              required
              data-testid="custom-column-formula-input"
            />
            <p className="text-xs text-slate-400 mt-1">
              Use {'{column_name}'} to reference columns. Supports +, -, *, / operators.
            </p>
          </div>

          <div>
            <Label className="text-white mb-2 block">Available Columns (click to add)</Label>
            <div className="bg-slate-700 border border-slate-600 rounded-lg p-3 max-h-40 overflow-y-auto">
              <div className="flex flex-wrap gap-2">
                {availableColumns.slice(0, 30).map((col) => (
                  <Badge
                    key={col}
                    variant="outline"
                    className="cursor-pointer hover:bg-slate-600"
                    onClick={() => addColumnToFormula(col)}
                    data-testid={`available-column-${col}`}
                  >
                    {col.replace(/_/g, ' ')}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Label className="text-white mb-2 block">Description (Optional)</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe what this column calculates..."
              className="bg-slate-700 border-slate-600 text-white"
              data-testid="custom-column-description-input"
            />
          </div>

          {error && (
            <div className="bg-red-900/20 border border-red-700 rounded-lg p-3 text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="border-slate-600 text-white hover:bg-slate-700"
              data-testid="cancel-custom-column-button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="create-custom-column-button"
            >
              <Plus className="w-4 h-4 mr-2" />
              {loading ? 'Creating...' : 'Create Column'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CustomColumnModal;