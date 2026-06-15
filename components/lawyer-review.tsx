'use client';

import { Scale, ExternalLink, Clock, CheckCircle, MessageSquare, Star, ArrowRight, Shield } from 'lucide-react';

const solicitors = [
  { id: 'l1', name: 'Victoria Hammond', firm: 'Hammond & Partners LLP', speciality: 'Commercial Contracts', rating: 4.9, reviews: 142, available: true, turnaround: '24-48hrs', rate: '£350/hr' },
  { id: 'l2', name: 'James Whitmore', firm: 'Whitmore Legal', speciality: 'Employment & IP', rating: 4.8, reviews: 89, available: true, turnaround: '48-72hrs', rate: '£280/hr' },
  { id: 'l3', name: 'Priya Mehta', firm: 'City Law Associates', speciality: 'Corporate & Finance', rating: 5.0, reviews: 63, available: false, turnaround: '72hrs+', rate: '£420/hr' },
];

const pendingReviews = [
  { id: 'pr1', contract: 'Sales Partnership Agreement', solicitor: 'Victoria Hammond', status: 'In Review', submitted: '2026-06-10', eta: '2026-06-17' },
  { id: 'pr2', contract: 'Distribution Agreement', solicitor: 'Requested', status: 'Pending Assignment', submitted: '2026-06-14', eta: '2026-06-20' },
];

export function LawyerReview() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-gray-900" style={{ fontSize: '20px', fontWeight: 700 }}>Lawyer Review</h2>
        <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>Get your contracts reviewed by qualified solicitors in our network. Fast turnaround, fixed fees.</p>
      </div>

      <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <Shield className="w-5 h-5 text-amber-600 flex-shrink-0" />
        <div className="flex-1">
          <p className="text-amber-800" style={{ fontSize: '13.5px', fontWeight: 600 }}>AI drafts are not a substitute for legal advice</p>
          <p className="text-amber-700" style={{ fontSize: '12.5px' }}>We strongly recommend having contracts above £10,000 reviewed by a qualified solicitor before signing.</p>
        </div>
        <button className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap" style={{ fontSize: '13px', fontWeight: 500 }}>
          <ArrowRight className="w-4 h-4" />
          Submit for Review
        </button>
      </div>

      {pendingReviews.length > 0 && (
        <div>
          <h3 className="text-gray-900 mb-3" style={{ fontSize: '14px', fontWeight: 600 }}>Active Reviews</h3>
          <div className="space-y-2">
            {pendingReviews.map(review => (
              <div key={review.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                  <Scale className="w-4.5 h-4.5 text-indigo-500" style={{ width: '18px', height: '18px' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>{review.contract}</div>
                  <div className="text-gray-400 mt-0.5" style={{ fontSize: '12px' }}>
                    Solicitor: {review.solicitor} · Submitted {review.submitted}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`px-2 py-0.5 rounded-md border ${review.status === 'In Review' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>
                    {review.status}
                  </span>
                  <div className="text-gray-400 mt-1" style={{ fontSize: '11px' }}>ETA: {review.eta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-gray-900 mb-3" style={{ fontSize: '14px', fontWeight: 600 }}>Available Solicitors</h3>
        <div className="grid grid-cols-1 gap-4">
          {solicitors.map(sol => (
            <div key={sol.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center text-white flex-shrink-0" style={{ fontSize: '16px', fontWeight: 700 }}>
                {sol.name.split(' ').map(n => n[0]).join('')}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-gray-900" style={{ fontSize: '14px', fontWeight: 600 }}>{sol.name}</span>
                  {sol.available ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 border border-emerald-200" style={{ fontSize: '10.5px', fontWeight: 600 }}>Available</span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200" style={{ fontSize: '10.5px', fontWeight: 600 }}>Busy</span>
                  )}
                </div>
                <div className="text-gray-500" style={{ fontSize: '12.5px' }}>{sol.firm} · {sol.speciality}</div>
                <div className="flex items-center gap-3 mt-1">
                  <div className="flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    <span className="text-gray-600" style={{ fontSize: '12px' }}>{sol.rating} ({sol.reviews} reviews)</span>
                  </div>
                  <span className="text-gray-300">·</span>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span className="text-gray-500" style={{ fontSize: '12px' }}>{sol.turnaround} turnaround</span>
                  </div>
                  <span className="text-gray-300">·</span>
                  <span className="text-gray-600" style={{ fontSize: '12px', fontWeight: 500 }}>{sol.rate}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white transition-colors" style={{ backgroundColor: sol.available ? '#4f46e5' : '#9ca3af', fontSize: '12.5px', fontWeight: 500 }}
                  disabled={!sol.available}>
                  <MessageSquare className="w-3.5 h-3.5" />
                  {sol.available ? 'Request Review' : 'Unavailable'}
                </button>
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '12.5px' }}>
                  <ExternalLink className="w-3.5 h-3.5" />
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
