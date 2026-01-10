import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import StockScreener from '@/components/StockScreener';

function App() {
  return (
    <div className="App min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<StockScreener />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;