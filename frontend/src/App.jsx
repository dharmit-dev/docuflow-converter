import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import ToolWorkspace from './pages/ToolWorkspace';

export default function App() {
  const [selectedTool, setSelectedTool] = useState(null);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        onGoHome={() => setSelectedTool(null)}
        showHomeButton={Boolean(selectedTool)}
      />

      <main className="flex-1">
        {selectedTool ? (
          <ToolWorkspace
            tool={selectedTool}
            onBack={() => setSelectedTool(null)}
          />
        ) : (
          <Home onSelectTool={setSelectedTool} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center text-xs text-slate-500 px-4">
        DocuFlow Converter — Files are processed temporarily and deleted automatically.
      </footer>
    </div>
  );
}
