'use client';

import { useState } from 'react';
import { Search, FileText, Star, ChevronRight, Sparkles, Clock, ArrowRight } from 'lucide-react';
import { mockTemplates, ContractCategory, Template } from '@/lib/mock-data';

interface TemplateLibraryProps {
  onUseTemplate: (templateId: string) => void;
}

const categories: ContractCategory[] = [
  'Commercial',
  'Confidentiality & IP',
  'Employment',
  'Property & Premises',
  'Corporate & Governance',
  'Finance',
  'Dispute & Resolution',
];

const categoryColors: Record<ContractCategory, { bg: string; text: string; border: string; dot: string }> = {
  'Commercial': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', dot: 'bg-indigo-500' },
  'Confidentiality & IP': { bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200', dot: 'bg-violet-500' },
  'Employment': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  'Property & Premises': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-500' },
  'Corporate & Governance': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', dot: 'bg-blue-500' },
  'Finance': { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', dot: 'bg-teal-500' },
  'Dispute & Resolution': { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', dot: 'bg-red-400' },
};

function CategoryTag({ category }: { category: ContractCategory }) {
  const col = categoryColors[category];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${col.bg} ${col.text} ${col.border}`} style={{ fontSize: '11px', fontWeight: 500 }}>
      <span className={`w-1.5 h-1.5 rounded-full ${col.dot}`}></span>
      {category}
    </span>
  );
}

export function TemplateLibrary({ onUseTemplate }: TemplateLibraryProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ContractCategory | 'all'>('all');

  const filtered = mockTemplates.filter(t => {
    const matchSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'all' || t.category === selectedCategory;
    return matchSearch && matchCat;
  });

  const popular = mockTemplates.filter(t => t.popular);

  const byCategory = categories.reduce((acc, cat) => {
    const templates = filtered.filter(t => t.category === cat);
    if (templates.length) acc[cat] = templates;
    return acc;
  }, {} as Record<ContractCategory, Template[]>);

  return (
    <div className="flex h-full">
      {/* Sidebar filter */}
      <div className="w-52 flex-shrink-0 border-r border-gray-200 bg-gray-50/50 p-4">
        <p className="text-gray-500 mb-3" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</p>
        <div className="space-y-0.5">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${selectedCategory === 'all' ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            style={{ fontSize: '13px' }}
          >
            All Templates
            <span className={`ml-2 ${selectedCategory === 'all' ? 'text-indigo-200' : 'text-gray-400'}`} style={{ fontSize: '11.5px' }}>({mockTemplates.length})</span>
          </button>
          {categories.map(cat => {
            const count = mockTemplates.filter(t => t.category === cat).length;
            const isActive = selectedCategory === cat;
            const col = categoryColors[cat];
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2 ${isActive ? `${col.bg} ${col.text}` : 'text-gray-600 hover:bg-gray-100'}`}
                style={{ fontSize: '13px' }}
              >
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${col.dot}`}></span>
                <span className="flex-1 truncate">{cat}</span>
                <span className={`${isActive ? col.text : 'text-gray-400'}`} style={{ fontSize: '11.5px' }}>({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Search bar */}
        <div className="p-5 border-b border-gray-200 bg-white">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search templates..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
              style={{ fontSize: '13.5px' }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Popular templates banner (only show when no filter) */}
          {selectedCategory === 'all' && !search && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Star className="w-4 h-4 text-amber-500" />
                <h3 className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>Most Used</h3>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {popular.map(t => {
                  const col = categoryColors[t.category];
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-xl border border-gray-200 p-4 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group relative"
                      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
                    >
                      <div className="absolute top-3 right-3">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      </div>
                      <div className={`w-8 h-8 rounded-lg ${col.bg} flex items-center justify-center mb-3`}>
                        <FileText className={`w-4 h-4 ${col.text}`} />
                      </div>
                      <div className="text-gray-900 mb-1 pr-4" style={{ fontSize: '13.5px', fontWeight: 600 }}>{t.name}</div>
                      <CategoryTag category={t.category} />
                      <p className="text-gray-400 mt-2 line-clamp-2" style={{ fontSize: '12px', lineHeight: '1.5' }}>{t.description}</p>
                      <button
                        onClick={() => onUseTemplate(t.id)}
                        className="mt-3 flex items-center gap-1 text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ fontSize: '12.5px', fontWeight: 500 }}
                      >
                        Use template <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Templates by category */}
          {Object.entries(byCategory).map(([cat, templates]) => (
            <div key={cat}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`w-2 h-2 rounded-full ${categoryColors[cat as ContractCategory].dot}`}></span>
                <h3 className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>{cat}</h3>
                <span className="text-gray-400" style={{ fontSize: '12px' }}>({templates.length})</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {templates.map(t => {
                  const col = categoryColors[t.category];
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-xl border border-gray-200 p-4 hover:border-indigo-300 hover:shadow-sm transition-all group"
                      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
                    >
                      <div className={`w-8 h-8 rounded-lg ${col.bg} flex items-center justify-center mb-3`}>
                        <FileText className={`w-4 h-4 ${col.text}`} />
                      </div>
                      <div className="text-gray-900 mb-1" style={{ fontSize: '13.5px', fontWeight: 600 }}>{t.name}</div>
                      <p className="text-gray-400 mt-1 line-clamp-2 mb-3" style={{ fontSize: '12px', lineHeight: '1.5' }}>{t.description}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-gray-400">
                          <Clock className="w-3 h-3" />
                          <span style={{ fontSize: '11px' }}>Reviewed {t.lastReviewed}</span>
                        </div>
                        <button
                          onClick={() => onUseTemplate(t.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                          style={{ fontSize: '12px', fontWeight: 500 }}
                        >
                          Use <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <Sparkles className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>No templates found</p>
              <p className="text-gray-400 mt-1" style={{ fontSize: '13px' }}>Try a different search or category filter.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
