import React from 'react';
import { ArrowRight } from 'lucide-react';
import { TOOLS } from '../toolsConfig';

export default function Home({ onSelectTool }) {
  return (
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-8 sm:py-12">
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Every Document Tool You Need, in One Place
        </h1>
        <p className="text-slate-600 mt-2.5 sm:mt-3 text-sm sm:text-lg">
          Merge, split, and convert PDFs, Word documents, and images quickly and securely.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
        {TOOLS.map((tool) => {
          const IconComponent = tool.icon;
          return (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool)}
              className={`group text-left bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-sm hover:shadow-md active:scale-[0.98] transition-transform duration-150 flex flex-col justify-between ${tool.borderHover}`}
            >
              <div>
                <div
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${tool.bgLight} ${tool.color} flex items-center justify-center mb-3.5 sm:mb-5`}
                >
                  <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug">
                  {tool.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 sm:mt-2 leading-relaxed line-clamp-3">
                  {tool.description}
                </p>
              </div>

              <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-slate-100 flex items-center text-xs sm:text-sm font-semibold text-indigo-600">
                Open Tool
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1 sm:ml-1.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
