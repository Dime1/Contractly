'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, List, CalendarDays, Clock, AlertCircle, CheckCircle } from 'lucide-react';

type ViewMode = 'calendar' | 'agenda';

export type CalendarEvent = {
  id: string
  contractName: string
  counterparty: string
  date: string       // YYYY-MM-DD
  type: 'active' | 'expiring_soon' | 'renewed' | 'notice'
  daysLeft: number
  isNoticeDeadline?: boolean
}

const eventColors: Partial<Record<'active' | 'expiring_soon' | 'renewed' | 'notice', { bg: string; text: string; dot: string; border: string }>> = {
  active: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-400', border: 'border-blue-200' },
  expiring_soon: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', border: 'border-amber-200' },
  renewed: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', border: 'border-emerald-200' },
  notice: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500', border: 'border-red-200' },
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export function RenewalCalendar({ events }: { events: CalendarEvent[] }) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
    setSelectedDay(null);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
    setSelectedDay(null);
  };

  const getEventsForDay = (day: number) => {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return events.filter(e => e.date === dateStr);
  };

  const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  const allMonthEvents = events.filter(e => {
    const d = new Date(e.date);
    return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
  }).sort((a, b) => a.date.localeCompare(b.date));

  const upcomingEvents = events
    .filter(e => new Date(e.date) >= new Date())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8);

  const getEventColor = (event: CalendarEvent) => {
    if (event.isNoticeDeadline) return eventColors.notice!;
    return eventColors[event.type] ?? eventColors.active!;
  };

  const legendItems = [
    { label: 'Notice Deadline', dot: 'bg-red-500' },
    { label: 'Expiring Soon', dot: 'bg-amber-500' },
    { label: 'Auto-Renewing', dot: 'bg-blue-400' },
    { label: 'Renewed', dot: 'bg-emerald-500' },
  ];

  return (
    <div className="flex h-full">
      {/* Calendar main area */}
      <div className="flex-1 flex flex-col overflow-hidden p-5">
        {/* Calendar controls */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <button onClick={prevMonth} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
              <ChevronLeft className="w-4 h-4 text-gray-500" />
            </button>
            <h2 className="text-gray-900" style={{ fontSize: '18px', fontWeight: 700 }}>
              {MONTHS[viewMonth]} {viewYear}
            </h2>
            <button onClick={nextMonth} className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
              <ChevronRight className="w-4 h-4 text-gray-500" />
            </button>
            <button
              onClick={() => { setViewYear(now.getFullYear()); setViewMonth(now.getMonth()); }}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
              style={{ fontSize: '12.5px' }}
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Legend */}
            <div className="flex items-center gap-3 mr-2">
              {legendItems.map(item => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${item.dot}`}></span>
                  <span className="text-gray-500" style={{ fontSize: '11.5px' }}>{item.label}</span>
                </div>
              ))}
            </div>

            {/* View toggle */}
            <div className="flex items-center rounded-lg border border-gray-200 overflow-hidden">
              <button
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-1.5 px-3 py-1.5 transition-colors ${viewMode === 'calendar' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
                style={{ fontSize: '12.5px' }}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Calendar
              </button>
              <button
                onClick={() => setViewMode('agenda')}
                className={`flex items-center gap-1.5 px-3 py-1.5 transition-colors ${viewMode === 'agenda' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
                style={{ fontSize: '12.5px' }}
              >
                <List className="w-3.5 h-3.5" />
                Agenda
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'calendar' ? (
          <div className="flex-1 bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            {/* Day headers */}
            <div className="grid grid-cols-7 border-b border-gray-100">
              {DAYS.map(day => (
                <div key={day} className="py-2.5 text-center text-gray-400 border-r border-gray-100 last:border-r-0" style={{ fontSize: '11.5px', fontWeight: 600 }}>
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="flex-1 grid grid-rows-6" style={{ gridTemplateRows: `repeat(${Math.ceil((firstDay + daysInMonth) / 7)}, 1fr)` }}>
              {Array.from({ length: Math.ceil((firstDay + daysInMonth) / 7) * 7 }).map((_, idx) => {
                const day = idx - firstDay + 1;
                const isValid = day >= 1 && day <= daysInMonth;
                const isToday = isValid && viewYear === now.getFullYear() && viewMonth === now.getMonth() && day === now.getDate();
                const isSelected = isValid && selectedDay === day;
                const dayEvents = isValid ? getEventsForDay(day) : [];

                return (
                  <div
                    key={idx}
                    className={`border-r border-b border-gray-100 last-of-type:border-r-0 p-1.5 transition-colors ${
                      isValid ? 'cursor-pointer hover:bg-gray-50' : 'bg-gray-50/30'
                    } ${isSelected ? 'ring-2 ring-indigo-400 ring-inset' : ''}`}
                    onClick={() => isValid && setSelectedDay(day)}
                  >
                    {isValid && (
                      <>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center mb-1 ${isToday ? 'bg-indigo-600 text-white' : 'text-gray-600'}`}
                          style={{ fontSize: '12px', fontWeight: isToday ? 700 : 400 }}>
                          {day}
                        </div>
                        <div className="space-y-0.5">
                          {dayEvents.slice(0, 2).map(event => {
                            const col = getEventColor(event);
                            return (
                              <div key={event.id} className={`flex items-center gap-1 px-1 py-0.5 rounded ${col.bg} ${col.text}`} style={{ fontSize: '10px', fontWeight: 500 }}>
                                <span className={`w-1 h-1 rounded-full ${col.dot} flex-shrink-0`}></span>
                                <span className="truncate">{event.contractName.split(' ').slice(0, 3).join(' ')}</span>
                              </div>
                            );
                          })}
                          {dayEvents.length > 2 && (
                            <div className="text-gray-400 px-1" style={{ fontSize: '10px' }}>+{dayEvents.length - 2} more</div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Agenda view */
          <div className="flex-1 bg-white rounded-xl border border-gray-200 overflow-y-auto" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div className="divide-y divide-gray-100">
              {upcomingEvents.length === 0 ? (
                <div className="flex items-center justify-center py-16 text-gray-400" style={{ fontSize: '13.5px' }}>
                  No upcoming renewals found.
                </div>
              ) : (
                upcomingEvents.map(event => {
                  const col = getEventColor(event);
                  const eventDate = new Date(event.date);
                  return (
                    <div key={event.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50/50 transition-colors">
                      <div className="text-center flex-shrink-0 w-12">
                        <div className="text-gray-400" style={{ fontSize: '11px' }}>{eventDate.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</div>
                        <div className="text-gray-900" style={{ fontSize: '22px', fontWeight: 700, lineHeight: 1 }}>{eventDate.getDate()}</div>
                      </div>
                      <div className="w-px h-10 bg-gray-200 flex-shrink-0"></div>
                      <div className={`w-2.5 h-2.5 rounded-full ${col.dot} flex-shrink-0`}></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-gray-900" style={{ fontSize: '13.5px', fontWeight: 600 }}>{event.contractName}</div>
                        <div className="text-gray-400" style={{ fontSize: '12px' }}>{event.counterparty}</div>
                      </div>
                      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${col.bg} border ${col.border}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${col.dot}`}></span>
                        <span className={`${col.text} font-medium`} style={{ fontSize: '12px' }}>
                          {event.isNoticeDeadline ? 'Notice Deadline' : event.type === 'expiring_soon' ? 'Expiring' : event.type === 'renewed' ? 'Renewed' : 'Renewal Due'}
                        </span>
                      </div>
                      {event.daysLeft > 0 && (
                        <div className="flex-shrink-0 text-gray-400" style={{ fontSize: '12px' }}>{event.daysLeft}d remaining</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sidebar — selected day or upcoming */}
      <div className="w-64 flex-shrink-0 border-l border-gray-200 bg-gray-50/50 p-4">
        {selectedDay && viewMode === 'calendar' ? (
          <>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white" style={{ fontSize: '14px', fontWeight: 700 }}>{selectedDay}</div>
              <div>
                <p className="text-gray-900" style={{ fontSize: '13px', fontWeight: 600 }}>{MONTHS[viewMonth]} {selectedDay}</p>
                <p className="text-gray-400" style={{ fontSize: '11.5px' }}>{viewYear}</p>
              </div>
            </div>
            {selectedDayEvents.length === 0 ? (
              <p className="text-gray-400" style={{ fontSize: '12.5px' }}>No events on this day.</p>
            ) : (
              <div className="space-y-2">
                {selectedDayEvents.map(event => {
                  const col = getEventColor(event);
                  return (
                    <div key={event.id} className={`p-3 rounded-xl border ${col.border} ${col.bg}`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`w-2 h-2 rounded-full ${col.dot}`}></span>
                        <span className={`${col.text} font-semibold`} style={{ fontSize: '11.5px' }}>
                          {event.isNoticeDeadline ? 'Notice Deadline' : event.type === 'expiring_soon' ? 'Expiring' : 'Renewal'}
                        </span>
                      </div>
                      <p className="text-gray-800" style={{ fontSize: '13px', fontWeight: 500 }}>{event.contractName}</p>
                      <p className="text-gray-500" style={{ fontSize: '11.5px' }}>{event.counterparty}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-gray-500 mb-3" style={{ fontSize: '11.5px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {viewMode === 'calendar' ? 'This Month' : 'Upcoming'}
            </p>
            <div className="space-y-2">
              {(viewMode === 'calendar' ? allMonthEvents : upcomingEvents.slice(0, 5)).map(event => {
                const col = getEventColor(event);
                const d = new Date(event.date);
                return (
                  <div key={event.id} className="flex items-start gap-2.5 py-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${col.dot} mt-1.5 flex-shrink-0`}></div>
                    <div className="min-w-0">
                      <p className="text-gray-700 truncate" style={{ fontSize: '12.5px', fontWeight: 500 }}>{event.contractName}</p>
                      <p className="text-gray-400" style={{ fontSize: '11px' }}>{d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                    </div>
                  </div>
                );
              })}
              {(viewMode === 'calendar' ? allMonthEvents : upcomingEvents).length === 0 && (
                <p className="text-gray-400" style={{ fontSize: '12.5px' }}>No events this month.</p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
