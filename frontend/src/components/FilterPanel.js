import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { X, Plus } from 'lucide-react';

const FilterPanel = ({ availableColumns, filters, onAddFilter, onRemoveFilter }) => {
  const [newFilter, setNewFilter] = useState({
    column: '',
    operator: 'greater',
    value: '',
    value2: '',
  });

  const operators = [
    { value: 'greater', label: '>' },
    { value: 'less', label: '<' },
    { value: 'equal', label: '=' },
    { value: 'in_range', label: 'Between' },
  ];

  const handleAddFilter = () => {
    if (newFilter.column && newFilter.value) {
      onAddFilter({
        ...newFilter,
        value: parseFloat(newFilter.value) || newFilter.value,
        value2: newFilter.value2 ? parseFloat(newFilter.value2) : null,
      });
      setNewFilter({ column: '', operator: 'greater', value: '', value2: '' });
    }
  };

  return (
    <Card className="bg-slate-800 border-slate-700" data-testid="filter-panel">
      <CardHeader>
        <CardTitle className="text-white">Active Filters</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Existing Filters */}
        <div className="flex flex-wrap gap-2 mb-4">
          {filters.length === 0 ? (
            <p className="text-slate-400 text-sm">No filters applied</p>
          ) : (
            filters.map((filter, index) => (
              <Badge
                key={index}
                variant="secondary"
                className="flex items-center gap-2 px-3 py-1"
                data-testid={`filter-badge-${index}`}
              >
                <span>
                  {filter.column} {filter.operator} {filter.value}
                  {filter.value2 && ` - ${filter.value2}`}
                </span>
                <X
                  className="w-3 h-3 cursor-pointer hover:text-red-400"
                  onClick={() => onRemoveFilter(index)}
                  data-testid={`remove-filter-${index}`}
                />
              </Badge>
            ))
          )}
        </div>

        {/* Add New Filter */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end" data-testid="add-filter-form">
          <div>
            <Label className="text-white mb-2 block">Column</Label>
            <Select value={newFilter.column} onValueChange={(val) => setNewFilter({ ...newFilter, column: val })}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                <SelectValue placeholder="Select column" />
              </SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600 text-white max-h-60">
                {availableColumns.map((col) => (
                  <SelectItem key={col} value={col}>
                    {col.replace(/_/g, ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-white mb-2 block">Operator</Label>
            <Select value={newFilter.operator} onValueChange={(val) => setNewFilter({ ...newFilter, operator: val })}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600 text-white">
                {operators.map((op) => (
                  <SelectItem key={op.value} value={op.value}>
                    {op.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-white mb-2 block">Value</Label>
            <Input
              type="number"
              value={newFilter.value}
              onChange={(e) => setNewFilter({ ...newFilter, value: e.target.value })}
              className="bg-slate-700 border-slate-600 text-white"
              placeholder="Enter value"
              data-testid="filter-value-input"
            />
          </div>

          {newFilter.operator === 'in_range' && (
            <div>
              <Label className="text-white mb-2 block">Value 2</Label>
              <Input
                type="number"
                value={newFilter.value2}
                onChange={(e) => setNewFilter({ ...newFilter, value2: e.target.value })}
                className="bg-slate-700 border-slate-600 text-white"
                placeholder="Enter value"
                data-testid="filter-value2-input"
              />
            </div>
          )}

          <Button
            onClick={handleAddFilter}
            className="bg-green-600 hover:bg-green-700"
            disabled={!newFilter.column || !newFilter.value}
            data-testid="add-filter-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Filter
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default FilterPanel;