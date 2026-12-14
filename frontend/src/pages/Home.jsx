import React from 'react';
import { ArrowRight } from 'lucide-react';
import { TOOLS } from '../toolsConfig';

export default function Home({ onSelectTool }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Every Document Tool You Need, in One Place
        </h1>
        <p className="text-slate-600 mt-3 text-base sm:text-lg">
          Merge, split, and convert PDFs, Word documents, and images quickly and securely.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {TOOLS.map((tool) => {
          const IconComponent = tool.icon;
          return (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool)}
              className={`group text-left bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${tool.borderHover}`}
            >
              <div>
                <div
                  className={`w-12 h-12 rounded-xl ${tool.bgLight} ${tool.color} flex items-center justify-center mb-5 group-hover:scale-105 transition-transform`}
                >
                  <IconComponent className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {tool.title}
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {tool.description}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center text-sm font-semibold text-indigo-600">
                Open Tool
                <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
