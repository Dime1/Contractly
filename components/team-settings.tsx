'use client';

import { useState } from 'react';
import { Plus, Mail, Shield, ChevronDown, X, Check, MoreHorizontal, Trash2, Edit2, ArrowRight, Users, Lock, Bell } from 'lucide-react';
import { mockTeamMembers, TeamRole, TeamMember } from '@/lib/mock-data';

const roleConfig: Record<TeamRole, { bg: string; text: string; border: string; description: string }> = {
  Admin: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', description: 'Full access including billing, team management, and all contracts' },
  Manager: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', description: 'Can create, edit, and manage contracts. Cannot access billing or team admin.' },
  Member: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', description: 'Can view and comment on assigned contracts. Can create drafts.' },
  Viewer: { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200', description: 'Read-only access to contracts they are given permission to view.' },
};

const approvalSteps = [
  { id: 's1', role: 'Contract Owner', label: 'Submits for review', description: 'Contract owner initiates the approval workflow' },
  { id: 's2', role: 'Manager', label: 'Commercial review', description: 'Manager reviews commercial terms and value' },
  { id: 's3', role: 'Legal Review', label: 'Legal sign-off', description: 'Legal team reviews compliance and risk clauses' },
  { id: 's4', role: 'Admin', label: 'Final approval', description: 'Admin gives final approval for contracts >£50k' },
];

function RoleBadge({ role }: { role: TeamRole }) {
  const cfg = roleConfig[role];
  return (
    <span className={`px-2 py-0.5 rounded-md border ${cfg.bg} ${cfg.text} ${cfg.border}`} style={{ fontSize: '11.5px', fontWeight: 600 }}>
      {role}
    </span>
  );
}

export function TeamSettings() {
  const [members, setMembers] = useState<TeamMember[]>(mockTeamMembers);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('Member');
  const [inviteSent, setInviteSent] = useState(false);
  const [activeSection, setActiveSection] = useState<'team' | 'roles' | 'workflow' | 'notifications'>('team');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const handleInvite = () => {
    if (!inviteEmail) return;
    setInviteSent(true);
    setTimeout(() => {
      setInviteSent(false);
      setShowInviteModal(false);
      setInviteEmail('');
    }, 2000);
  };

  const handleChangeRole = (memberId: string, newRole: TeamRole) => {
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role: newRole } : m));
    setOpenMenuId(null);
  };

  const sectionItems = [
    { id: 'team', label: 'Team Members', icon: Users },
    { id: 'roles', label: 'Roles & Permissions', icon: Shield },
    { id: 'workflow', label: 'Approval Workflow', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="flex h-full">
      {/* Settings sidebar */}
      <div className="w-52 flex-shrink-0 border-r border-gray-200 bg-gray-50/50 p-4">
        <p className="text-gray-400 mb-2" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Settings</p>
        <nav className="space-y-0.5">
          {sectionItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id as 'team' | 'roles' | 'workflow' | 'notifications')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
                  activeSection === item.id ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
                style={{ fontSize: '13px' }}
              >
                <Icon className={`w-4 h-4 ${activeSection === item.id ? 'text-white' : 'text-gray-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeSection === 'team' && (
          <div className="max-w-3xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Team Members</h3>
                <p className="text-gray-500 mt-0.5" style={{ fontSize: '13px' }}>{members.length} members · Pro plan allows up to 25 seats</p>
              </div>
              <button
                onClick={() => setShowInviteModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white transition-colors"
                style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500 }}
              >
                <Plus className="w-4 h-4" />
                Invite Member
              </button>
            </div>

            {/* Search / filter */}
            <div className="flex items-center gap-3">
              {(['Admin', 'Manager', 'Member', 'Viewer'] as TeamRole[]).map(role => {
                const cfg = roleConfig[role];
                const count = members.filter(m => m.role === role).length;
                return (
                  <span key={role} className={`px-2.5 py-1 rounded-lg border ${cfg.bg} ${cfg.text} ${cfg.border}`} style={{ fontSize: '12px', fontWeight: 500 }}>
                    {role} ({count})
                  </span>
                );
              })}
            </div>

            {/* Members table */}
            <div className="bg-white rounded-xl border border-gray-200" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="px-4 py-3 text-left text-gray-400" style={{ fontSize: '11.5px', fontWeight: 600 }}>Member</th>
                    <th className="px-4 py-3 text-left text-gray-400" style={{ fontSize: '11.5px', fontWeight: 600 }}>Role</th>
                    <th className="px-4 py-3 text-left text-gray-400" style={{ fontSize: '11.5px', fontWeight: 600 }}>Joined</th>
                    <th className="px-4 py-3 text-left text-gray-400" style={{ fontSize: '11.5px', fontWeight: 600 }}>Last Active</th>
                    <th className="px-4 py-3 text-left text-gray-400" style={{ fontSize: '11.5px', fontWeight: 600 }}></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {members.map(member => (
                    <tr key={member.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full ${member.avatarColor} flex items-center justify-center text-white flex-shrink-0`} style={{ fontSize: '12px', fontWeight: 700 }}>
                            {member.initials}
                          </div>
                          <div>
                            <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 500 }}>
                              {member.name}
                              {member.id === 'u1' && <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600" style={{ fontSize: '10.5px' }}>You</span>}
                            </div>
                            <div className="text-gray-400" style={{ fontSize: '12px' }}>{member.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="relative">
                          <button
                            onClick={() => setOpenMenuId(openMenuId === member.id ? null : member.id)}
                            disabled={member.id === 'u1'}
                            className="flex items-center gap-1.5 disabled:cursor-not-allowed"
                          >
                            <RoleBadge role={member.role} />
                            {member.id !== 'u1' && <ChevronDown className="w-3 h-3 text-gray-400" />}
                          </button>
                          {openMenuId === member.id && (
                            <div className="absolute top-full left-0 mt-1 w-48 bg-white rounded-xl border border-gray-200 shadow-lg z-10 overflow-hidden">
                              {(['Admin', 'Manager', 'Member', 'Viewer'] as TeamRole[]).map(role => (
                                <button
                                  key={role}
                                  onClick={() => handleChangeRole(member.id, role)}
                                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-gray-50 transition-colors ${member.role === role ? 'bg-gray-50' : ''}`}
                                >
                                  <div>
                                    <RoleBadge role={role} />
                                    <p className="text-gray-500 mt-0.5" style={{ fontSize: '11px' }}>{roleConfig[role].description.slice(0, 40)}...</p>
                                  </div>
                                  {member.role === role && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-gray-500" style={{ fontSize: '12.5px' }}>{member.joinedDate}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-gray-500" style={{ fontSize: '12.5px' }}>{member.lastActive}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        {member.id !== 'u1' && (
                          <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'roles' && (
          <div className="max-w-3xl space-y-4">
            <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Roles & Permissions</h3>
            <p className="text-gray-500" style={{ fontSize: '13.5px' }}>Define what each role can do within Contractly.</p>

            {(['Admin', 'Manager', 'Member', 'Viewer'] as TeamRole[]).map(role => {
              const cfg = roleConfig[role];
              const permissions = {
                Admin: ['View all contracts', 'Create contracts', 'Edit contracts', 'Delete contracts', 'Manage templates', 'Invite members', 'Change roles', 'Billing & plan'],
                Manager: ['View all contracts', 'Create contracts', 'Edit contracts', 'Manage templates', 'View team'],
                Member: ['View assigned contracts', 'Create drafts', 'Comment on contracts', 'View templates'],
                Viewer: ['View assigned contracts', 'Download documents'],
              }[role];

              return (
                <div key={role} className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <RoleBadge role={role} />
                    <span className="text-gray-500" style={{ fontSize: '12.5px' }}>{cfg.description}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {permissions.map(perm => (
                      <span key={perm} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-50 border border-gray-200 text-gray-600" style={{ fontSize: '12px' }}>
                        <Check className="w-3 h-3 text-emerald-500" />
                        {perm}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeSection === 'workflow' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Approval Workflow</h3>
              <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>Configure the approval chain for contract sign-off. Drag steps to reorder.</p>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div className="flex items-center gap-2 mb-4">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200" style={{ fontSize: '12px', fontWeight: 600 }}>Standard Approval Chain</span>
                <span className="text-gray-400" style={{ fontSize: '12px' }}>· Applies to contracts &gt; £10,000</span>
              </div>

              <div className="relative">
                <div className="absolute left-5 top-6 bottom-6 w-px bg-gray-200 z-0"></div>
                <div className="space-y-3">
                  {approvalSteps.map((step, idx) => (
                    <div key={step.id} className="flex items-center gap-4 relative z-10">
                      <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white flex-shrink-0" style={{ fontSize: '13px', fontWeight: 700 }}>
                        {idx + 1}
                      </div>
                      <div className="flex-1 bg-gray-50 rounded-xl border border-gray-200 p-3.5 flex items-center gap-3">
                        <div className="flex-1">
                          <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 600 }}>{step.role}</div>
                          <div className="text-gray-500" style={{ fontSize: '12px' }}>{step.description}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-500" style={{ fontSize: '11px' }}>{step.label}</span>
                        {idx < approvalSteps.length - 1 && <ArrowRight className="w-4 h-4 text-gray-400" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2">
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-gray-300 text-gray-500 hover:border-indigo-300 hover:text-indigo-600 transition-colors" style={{ fontSize: '13px' }}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Step
                </button>
                <button className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Save Workflow
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <h4 className="text-gray-900 mb-3" style={{ fontSize: '14px', fontWeight: 600 }}>Approval Thresholds</h4>
              <div className="space-y-3">
                {[
                  { label: 'Contracts under £10,000', workflow: 'Owner only', approvers: 1 },
                  { label: 'Contracts £10,000 – £50,000', workflow: 'Owner → Manager', approvers: 2 },
                  { label: 'Contracts over £50,000', workflow: 'Full approval chain', approvers: 4 },
                ].map(tier => (
                  <div key={tier.label} className="flex items-center justify-between py-2.5 border-b border-gray-100 last:border-b-0">
                    <span className="text-gray-700" style={{ fontSize: '13.5px' }}>{tier.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500" style={{ fontSize: '12.5px' }}>{tier.workflow}</span>
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-600 border border-indigo-200" style={{ fontSize: '11px', fontWeight: 600 }}>
                        {tier.approvers} approver{tier.approvers !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="max-w-xl space-y-4">
            <h3 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>Notification Preferences</h3>
            <p className="text-gray-500" style={{ fontSize: '13.5px' }}>Configure how and when you receive alerts about contract activity.</p>

            {[
              { category: 'Deadline Alerts', items: [
                { label: 'Notice period deadlines', sub: 'Alerts when notice period action window opens', defaultOn: true },
                { label: 'Contract expiry (7 days)', sub: 'Alert 7 days before contract expiry', defaultOn: true },
                { label: 'Contract expiry (30 days)', sub: 'Alert 30 days before contract expiry', defaultOn: true },
              ]},
              { category: 'Action Required', items: [
                { label: 'Pending signature (>7 days)', sub: 'Chase alert when signature is overdue', defaultOn: true },
                { label: 'Obligation milestones', sub: 'Reminders for contractual obligations', defaultOn: false },
              ]},
              { category: 'Channels', items: [
                { label: 'In-app notifications', sub: 'Alerts within Contractly dashboard', defaultOn: true },
                { label: 'Email digest (daily)', sub: 'Daily summary of pending actions', defaultOn: true },
                { label: 'WhatsApp alerts', sub: 'Critical deadline alerts via WhatsApp', defaultOn: true },
              ]},
            ].map(section => (
              <div key={section.category} className="bg-white rounded-xl border border-gray-200 overflow-hidden" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                  <span className="text-gray-700" style={{ fontSize: '13px', fontWeight: 600 }}>{section.category}</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {section.items.map(item => (
                    <div key={item.label} className="flex items-center justify-between px-4 py-3.5">
                      <div>
                        <div className="text-gray-800" style={{ fontSize: '13.5px', fontWeight: 500 }}>{item.label}</div>
                        <div className="text-gray-400" style={{ fontSize: '12px' }}>{item.sub}</div>
                      </div>
                      <button
                        className={`w-11 h-6 rounded-full transition-colors flex items-center flex-shrink-0 ${item.defaultOn ? 'bg-indigo-600 justify-end' : 'bg-gray-200 justify-start'}`}
                        style={{ padding: '2px' }}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-sm"></span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Invite modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md" style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.12)' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-gray-900" style={{ fontSize: '15px', fontWeight: 600 }}>Invite Team Member</h3>
              <button onClick={() => setShowInviteModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>

            {inviteSent ? (
              <div className="px-5 py-8 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-6 h-6 text-emerald-500" />
                </div>
                <p className="text-gray-900" style={{ fontSize: '15px', fontWeight: 600 }}>Invitation sent!</p>
                <p className="text-gray-400 mt-1" style={{ fontSize: '13px' }}>An invite has been sent to {inviteEmail}</p>
              </div>
            ) : (
              <div className="px-5 py-5 space-y-4">
                <div>
                  <label className="block text-gray-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="email"
                      placeholder="colleague@company.com"
                      value={inviteEmail}
                      onChange={e => setInviteEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
                      style={{ fontSize: '13.5px' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-700 mb-1.5" style={{ fontSize: '13px', fontWeight: 500 }}>Role</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Manager', 'Member', 'Viewer', 'Admin'] as TeamRole[]).map(role => {
                      const cfg = roleConfig[role];
                      return (
                        <button
                          key={role}
                          onClick={() => setInviteRole(role)}
                          className={`text-left px-3 py-2.5 rounded-xl border-2 transition-all ${inviteRole === role ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <RoleBadge role={role} />
                            {inviteRole === role && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                          </div>
                          <p className="text-gray-400" style={{ fontSize: '11px' }}>{cfg.description.slice(0, 50)}...</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setShowInviteModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                    style={{ fontSize: '13.5px', fontWeight: 500 }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleInvite}
                    disabled={!inviteEmail}
                    className="flex-1 py-2.5 rounded-xl text-white disabled:opacity-40 transition-colors"
                    style={{ backgroundColor: '#4f46e5', fontSize: '13.5px', fontWeight: 500 }}
                  >
                    Send Invite
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
