'use client';

import { useState } from 'react';
import { CheckCircle, ChevronRight, ChevronLeft, Sparkles, AlertTriangle, AlertCircle, Info, FileText, ArrowRight, Shield } from 'lucide-react';
import { mockTemplates, ContractCategory } from '@/lib/mock-data';

interface AIDraftingProps {
  initialTemplateId?: string;
}

type Step = 'template' | 'questionnaire' | 'review' | 'risks';

const steps: { id: Step; label: string; description: string }[] = [
  { id: 'template', label: 'Select Template', description: 'Choose a starting template' },
  { id: 'questionnaire', label: 'Questionnaire', description: 'Fill in contract details' },
  { id: 'review', label: 'Review Draft', description: 'Review generated document' },
  { id: 'risks', label: 'Risk Analysis', description: 'AI-flagged risk clauses' },
];

const riskFlags = [
  {
    id: 'r1',
    level: 'high' as const,
    clause: 'Clause 8.3 — Liability Cap',
    issue: 'Unlimited liability exposure',
    description: 'The current draft does not include a liability cap. In the event of a dispute, your company could face unlimited financial liability.',
    suggestion: 'Add a mutual liability cap of 12 months\' fees or £500,000 (whichever is lower). See standard Clause 8.3(b) language.',
    clauseText: '"Each party\'s aggregate liability arising under or in connection with this Agreement shall not exceed..."',
  },
  {
    id: 'r2',
    level: 'medium' as const,
    clause: 'Clause 12.1 — Intellectual Property Ownership',
    issue: 'IP ownership ambiguity',
    description: 'The IP assignment clause is ambiguous regarding pre-existing IP contributed by the vendor. This may create ownership disputes later.',
    suggestion: 'Clarify that "Background IP" remains with each party, while "Foreground IP" (work product created for this contract) is assigned to you.',
    clauseText: '"All intellectual property rights in and to the Deliverables shall..."',
  },
  {
    id: 'r3',
    level: 'medium' as const,
    clause: 'Clause 4.2 — Payment Terms',
    issue: 'Late payment interest rate',
    description: 'The late payment interest clause references a flat 5% rate, which may conflict with the Late Payment of Commercial Debts Act 1998.',
    suggestion: 'Reference the statutory rate (Bank of England base rate + 8%) to remain compliant with UK legislation.',
    clauseText: '"Interest on overdue invoices shall accrue at a rate of 5% per annum..."',
  },
  {
    id: 'r4',
    level: 'low' as const,
    clause: 'Clause 17.1 — Governing Law',
    issue: 'Jurisdiction specification',
    description: 'The governing law clause specifies England and Wales, which is appropriate but may create practical issues if the counterparty is based in Scotland or internationally.',
    suggestion: 'Consider adding an alternative dispute resolution mechanism (e.g., ICC arbitration) as a fallback for cross-border disputes.',
    clauseText: '"This Agreement shall be governed by and construed in accordance with the laws of England and Wales..."',
  },
];

const questionnaireFields = [
  { id: 'party1', label: 'Your Company Name', placeholder: 'Acme Corp Ltd', type: 'text', required: true },
  { id: 'party2', label: 'Counterparty Name', placeholder: 'Supplier XYZ Ltd', type: 'text', required: true },
  { id: 'startDate', label: 'Effective Date', placeholder: '', type: 'date', required: true },
  { id: 'endDate', label: 'End Date', placeholder: '', type: 'date', required: true },
  { id: 'value', label: 'Contract Value (£)', placeholder: '50,000', type: 'number', required: false },
  { id: 'noticePeriod', label: 'Notice Period (days)', placeholder: '30', type: 'number', required: true },
  { id: 'governingLaw', label: 'Governing Law', placeholder: 'England and Wales', type: 'text', required: true },
  { id: 'paymentTerms', label: 'Payment Terms (days)', placeholder: '30', type: 'number', required: true },
  { id: 'liabilityCap', label: 'Liability Cap (£)', placeholder: '500,000', type: 'number', required: false },
  { id: 'autoRenewal', label: 'Auto-Renewal?', placeholder: '', type: 'select', options: ['Yes', 'No'], required: true },
];

const riskLevelConfig = {
  high: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', icon: AlertCircle, iconColor: 'text-red-500', badgeBg: 'bg-red-100', label: 'High Risk' },
  medium: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', icon: AlertTriangle, iconColor: 'text-amber-500', badgeBg: 'bg-amber-100', label: 'Medium Risk' },
  low: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', icon: Info, iconColor: 'text-blue-500', badgeBg: 'bg-blue-100', label: 'Low Risk' },
};

export function AIDrafting({ initialTemplateId }: AIDraftingProps) {
  const [currentStep, setCurrentStep] = useState<Step>('template');
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(initialTemplateId ?? null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [expandedRisk, setExpandedRisk] = useState<string | null>('r1');
  const [acceptedRisks, setAcceptedRisks] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  const stepIndex = steps.findIndex(s => s.id === currentStep);
  const currentTemplate = mockTemplates.find(t => t.id === selectedTemplate);

  const handleNext = () => {
    if (currentStep === 'questionnaire') {
      setGenerating(true);
      setTimeout(() => {
        setGenerating(false);
        const nextIdx = stepIndex + 1;
        if (nextIdx < steps.length) setCurrentStep(steps[nextIdx].id);
      }, 1800);
    } else {
      const nextIdx = stepIndex + 1;
      if (nextIdx < steps.length) setCurrentStep(steps[nextIdx].id);
    }
  };

  const handleBack = () => {
    const prevIdx = stepIndex - 1;
    if (prevIdx >= 0) setCurrentStep(steps[prevIdx].id);
  };

  const canProceed = () => {
    if (currentStep === 'template') return !!selectedTemplate;
    if (currentStep === 'questionnaire') return true;
    return true;
  };

  const highRiskCount = riskFlags.filter(r => r.level === 'high').length;
  const mediumRiskCount = riskFlags.filter(r => r.level === 'medium').length;

  return (
    <div className="flex flex-col h-full">
      {/* Disclaimer banner */}
      <div className="flex items-center gap-3 px-5 py-2.5 bg-amber-50 border-b border-amber-200">
        <Shield className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <p className="text-amber-800" style={{ fontSize: '12.5px' }}>
          <strong>Legal Disclaimer:</strong> AI-generated drafts are for reference only and do not constitute legal advice. We strongly recommend having all contracts reviewed by a qualified solicitor before signing.
        </p>
      </div>

      {/* Step progress */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-0 max-w-2xl">
          {steps.map((step, idx) => {
            const isActive = step.id === currentStep;
            const isCompleted = idx < stepIndex;
            return (
              <div key={step.id} className="flex items-center">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                    isCompleted ? 'bg-emerald-500' : isActive ? 'bg-indigo-600' : 'bg-gray-100'
                  }`}>
                    {isCompleted ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <span className={`${isActive ? 'text-white' : 'text-gray-400'}`} style={{ fontSize: '12px', fontWeight: 700 }}>{idx + 1}</span>
                    )}
                  </div>
                  <div>
                    <div className={`${isActive ? 'text-gray-900' : isCompleted ? 'text-emerald-700' : 'text-gray-400'}`} style={{ fontSize: '12.5px', fontWeight: isActive ? 600 : 400 }}>
                      {step.label}
                    </div>
                    <div className="text-gray-400" style={{ fontSize: '11px' }}>{step.description}</div>
                  </div>
                </div>
                {idx < steps.length - 1 && (
                  <div className={`w-12 h-px mx-3 flex-shrink-0 ${idx < stepIndex ? 'bg-emerald-400' : 'bg-gray-200'}`}></div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Step 1: Template Selection */}
        {currentStep === 'template' && (
          <div className="max-w-3xl">
            <h3 className="text-gray-900 mb-1" style={{ fontSize: '18px', fontWeight: 700 }}>Select a Template</h3>
            <p className="text-gray-500 mb-5" style={{ fontSize: '13.5px' }}>Choose a template to start drafting your contract. Our AI will guide you through the customisation.</p>
            <div className="grid grid-cols-2 gap-3">
              {mockTemplates.map(t => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTemplate(t.id)}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${
                    selectedTemplate === t.id ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${selectedTemplate === t.id ? 'bg-indigo-100' : 'bg-gray-100'}`}>
                      <FileText className={`w-4 h-4 ${selectedTemplate === t.id ? 'text-indigo-600' : 'text-gray-500'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`${selectedTemplate === t.id ? 'text-indigo-900' : 'text-gray-900'}`} style={{ fontSize: '13px', fontWeight: 600 }}>{t.name}</span>
                        {t.popular && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 border border-amber-200" style={{ fontSize: '10px', fontWeight: 600 }}>Popular</span>}
                      </div>
                      <span className="text-gray-400" style={{ fontSize: '11px' }}>{t.category}</span>
                      <p className="text-gray-500 mt-1" style={{ fontSize: '12px', lineHeight: '1.4' }}>{t.description}</p>
                    </div>
                    {selectedTemplate === t.id && (
                      <CheckCircle className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Questionnaire */}
        {currentStep === 'questionnaire' && (
          <div className="max-w-xl">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Contract Details</h3>
              {currentTemplate && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200" style={{ fontSize: '11.5px', fontWeight: 500 }}>{currentTemplate.name}</span>
              )}
            </div>
            <p className="text-gray-500 mb-5" style={{ fontSize: '13.5px' }}>Answer the questions below and our AI will generate a tailored draft contract.</p>

            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              {questionnaireFields.map(field => (
                <div key={field.id}>
                  <label className="block text-gray-700 mb-1" style={{ fontSize: '13px', fontWeight: 500 }}>
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
                      style={{ fontSize: '13.5px' }}
                      value={formData[field.id] ?? ''}
                      onChange={e => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
                    >
                      <option value="">Select...</option>
                      {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  ) : (
                    <input
                      type={field.type}
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
                      style={{ fontSize: '13.5px' }}
                      value={formData[field.id] ?? ''}
                      onChange={e => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Review Draft */}
        {currentStep === 'review' && (
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Review Generated Draft</h3>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200" style={{ fontSize: '11.5px', fontWeight: 500 }}>
                <Sparkles className="w-3 h-3" /> AI Generated
              </span>
            </div>
            <p className="text-gray-500 mb-5" style={{ fontSize: '13.5px' }}>Review the draft contract below. You can edit directly in the document or proceed to AI risk analysis.</p>
            <div className="bg-white rounded-xl border border-gray-200 p-8" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)', fontFamily: 'Georgia, serif' }}>
              <div className="text-center mb-8">
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#111' }}>{currentTemplate?.name?.toUpperCase()}</h2>
                <p className="text-gray-500 mt-1" style={{ fontSize: '13px' }}>Draft prepared by Contractly AI · {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
              {[
                { heading: '1. PARTIES', content: `This Agreement is entered into as of ${formData.startDate || '[EFFECTIVE DATE]'} ("Effective Date") between:\n\n${formData.party1 || '[YOUR COMPANY]'} ("Client"), and\n\n${formData.party2 || '[COUNTERPARTY]'} ("Service Provider").` },
                { heading: '2. SERVICES', content: 'The Service Provider agrees to provide the services as detailed in Schedule 1 attached hereto (the "Services"), in accordance with the terms and conditions of this Agreement.' },
                { heading: '3. TERM', content: `This Agreement shall commence on the Effective Date and shall continue until ${formData.endDate || '[END DATE]'}, unless earlier terminated in accordance with Clause 14 ("Term").` },
                { heading: '4. FEES AND PAYMENT', content: `The Client shall pay the Service Provider a fee of £${formData.value || '[AMOUNT]'} (the "Fees") in accordance with the payment schedule set out in Schedule 2. Payment terms are ${formData.paymentTerms || '30'} days from date of invoice.` },
                { heading: '5. INTELLECTUAL PROPERTY', content: 'All intellectual property rights in the Deliverables shall, upon full payment of the Fees, vest in the Client absolutely. The Service Provider shall retain ownership of all Background IP...' },
              ].map(section => (
                <div key={section.heading} className="mb-6">
                  <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#1f2937', marginBottom: '8px' }}>{section.heading}</h4>
                  <p style={{ fontSize: '13px', color: '#374151', lineHeight: '1.8', whiteSpace: 'pre-line' }}>{section.content}</p>
                </div>
              ))}
              <p className="text-gray-400 text-center mt-8" style={{ fontSize: '12px' }}>[Continues for 24 more clauses…]</p>
            </div>
          </div>
        )}

        {/* Step 4: Risk Flags */}
        {currentStep === 'risks' && (
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>AI Risk Analysis</h3>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200" style={{ fontSize: '11.5px', fontWeight: 500 }}>
                <AlertCircle className="w-3 h-3" /> {highRiskCount} High Risk
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200" style={{ fontSize: '11.5px', fontWeight: 500 }}>
                <AlertTriangle className="w-3 h-3" /> {mediumRiskCount} Medium
              </span>
            </div>
            <p className="text-gray-500 mb-5" style={{ fontSize: '13.5px' }}>
              Our AI has analysed your draft and flagged {riskFlags.length} clauses that may need attention. Review and decide whether to accept or address each risk.
            </p>

            <div className="space-y-3">
              {riskFlags.map(flag => {
                const cfg = riskLevelConfig[flag.level];
                const Icon = cfg.icon;
                const isExpanded = expandedRisk === flag.id;
                const isAccepted = acceptedRisks.includes(flag.id);

                return (
                  <div key={flag.id} className={`rounded-xl border ${cfg.border} ${isAccepted ? 'opacity-60' : ''} overflow-hidden transition-all`}>
                    <button
                      onClick={() => setExpandedRisk(isExpanded ? null : flag.id)}
                      className={`w-full flex items-center gap-3 p-4 text-left ${cfg.bg} transition-colors`}
                    >
                      <div className={`w-7 h-7 rounded-lg ${cfg.badgeBg} flex items-center justify-center flex-shrink-0`}>
                        <Icon className={`w-3.5 h-3.5 ${cfg.iconColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-gray-800" style={{ fontSize: '13.5px', fontWeight: 600 }}>{flag.clause}</span>
                          <span className={`px-1.5 py-0.5 rounded ${cfg.badgeBg} ${cfg.text} border ${cfg.border}`} style={{ fontSize: '10.5px', fontWeight: 600 }}>
                            {cfg.label}
                          </span>
                          {isAccepted && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 border border-emerald-200" style={{ fontSize: '10.5px' }}>Accepted</span>}
                        </div>
                        <p className="text-gray-600 mt-0.5" style={{ fontSize: '12.5px' }}>{flag.issue}</p>
                      </div>
                      <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                    </button>

                    {isExpanded && (
                      <div className="bg-white border-t border-gray-100 p-4 space-y-3">
                        <div>
                          <p className="text-gray-500 mb-1" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Issue Identified</p>
                          <p className="text-gray-700" style={{ fontSize: '13px', lineHeight: '1.6' }}>{flag.description}</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                          <p className="text-gray-500 mb-1" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' }}>Current clause language</p>
                          <p className="text-gray-600 italic" style={{ fontSize: '12.5px', lineHeight: '1.5' }}>{flag.clauseText}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 mb-1" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>AI Suggestion</p>
                          <p className="text-gray-700" style={{ fontSize: '13px', lineHeight: '1.6' }}>{flag.suggestion}</p>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white transition-colors" style={{ backgroundColor: '#4f46e5', fontSize: '12.5px', fontWeight: 500 }}
                            onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#4338ca')}
                            onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#4f46e5')}>
                            Apply Suggestion
                          </button>
                          <button
                            onClick={() => setAcceptedRisks(prev => isAccepted ? prev.filter(id => id !== flag.id) : [...prev, flag.id])}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                            style={{ fontSize: '12.5px', fontWeight: 500 }}
                          >
                            {isAccepted ? 'Un-accept Risk' : 'Accept Risk As-Is'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Generating overlay */}
        {generating && (
          <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="text-center">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center mb-4 mx-auto animate-pulse">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <p className="text-gray-900" style={{ fontSize: '16px', fontWeight: 600 }}>Generating your contract...</p>
              <p className="text-gray-400 mt-1" style={{ fontSize: '13.5px' }}>AI is drafting based on your inputs</p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation footer */}
      <div className="flex-shrink-0 bg-white border-t border-gray-200 px-6 py-4 flex items-center justify-between">
        <button
          onClick={handleBack}
          disabled={stepIndex === 0}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          style={{ fontSize: '13.5px', fontWeight: 500 }}
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          {steps.map((step, idx) => (
            <div key={step.id} className={`w-1.5 h-1.5 rounded-full ${idx === stepIndex ? 'bg-indigo-600' : idx < stepIndex ? 'bg-emerald-400' : 'bg-gray-200'}`} />
          ))}
        </div>

        {currentStep === 'risks' ? (
          <button
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-white transition-colors"
            style={{ backgroundColor: '#059669', fontSize: '13.5px', fontWeight: 500 }}
          >
            <CheckCircle className="w-4 h-4" />
            Finalise & Save Contract
          </button>
        ) : (
          <button
            onClick={handleNext}
            disabled={!canProceed()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500 }}
          >
            {currentStep === 'questionnaire' ? (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Draft
              </>
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
