import React, { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Play, PlusCircle, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { findExperimentByIdOrSlug } from '../data/experimentsCatalog';
import type { ClassroomStudentProgress, ClassroomSummary } from '../types/auth';
import { apiRequest } from '../utils/apiClient';
import { HardwareButton } from './TactileControls';

interface ClassroomPanelProps {
  onLaunchExperiment: (experimentId: string) => void;
}

export const ClassroomPanel: React.FC<ClassroomPanelProps> = ({ onLaunchExperiment }) => {
  const { user } = useAuth();
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([]);
  const [joinCode, setJoinCode] = useState('QLAB-42');
  const [newClassName, setNewClassName] = useState('');
  const [selectedRoster, setSelectedRoster] = useState<{
    classroomName: string;
    students: ClassroomStudentProgress[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadClassrooms = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ items: ClassroomSummary[] }>('/api/classrooms');
      setClassrooms(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load classrooms');
    }
  }, [user]);

  useEffect(() => {
    void loadClassrooms();
  }, [loadClassrooms]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/classrooms/join', {
        method: 'POST',
        body: JSON.stringify({ joinCode }),
      });
      void loadClassrooms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join classroom');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/classrooms', {
        method: 'POST',
        body: JSON.stringify({
          name: newClassName,
          assignedExperimentIds: ['exp-001', 'exp-058', 'exp-073', 'exp-005'],
        }),
      });
      setNewClassName('');
      void loadClassrooms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create classroom');
    }
  };

  const loadRoster = async (cls: ClassroomSummary) => {
    try {
      const res = await apiRequest<{ items: ClassroomStudentProgress[] }>(
        `/api/classrooms/${cls.id}/roster`,
      );
      setSelectedRoster({ classroomName: cls.name, students: res.items });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Roster access denied');
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-4">
      <div className="lab-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <GraduationCap className="w-7 h-7 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-display text-xl font-bold">Classrooms & RBAC Lab Groups</h2>
            <p className="text-xs opacity-75">
              Role:{' '}
              <span className="font-mono-tech text-[var(--accent-primary)]">{user?.role}</span> •
              Try seeded join code <code className="font-mono-tech">QLAB-42</code> as a student.
            </p>
          </div>
        </div>

        <form onSubmit={handleJoin} className="flex items-center gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Join Code (QLAB-42)"
            className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs font-mono-tech w-36"
          />
          <HardwareButton type="submit" variant="primary">
            Join Group
          </HardwareButton>
        </form>
      </div>

      {(user?.role === 'TEACHER' || user?.role === 'ADMIN') && (
        <form onSubmit={handleCreate} className="lab-panel p-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            required
            placeholder="New Classroom Name (e.g. Electromagnetism Fall 2026)"
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
          />
          <HardwareButton type="submit" variant="primary">
            <PlusCircle className="w-4 h-4" /> Create Classroom
          </HardwareButton>
        </form>
      )}

      {error && (
        <div className="lab-panel p-3 border-[var(--accent-secondary)] text-xs text-[var(--accent-secondary)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {classrooms.map((cls) => (
          <div key={cls.id} className="lab-panel p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">{cls.name}</h3>
                <div className="text-xs opacity-75">
                  Instructor: {cls.teacherName} • {cls.memberCount} students
                </div>
              </div>
              <span className="font-mono-tech text-xs px-2.5 py-1 rounded bg-[var(--bg-hardware-deep)] border border-[var(--accent-primary)] text-[var(--accent-primary)]">
                {cls.joinCode}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {cls.assignedExperimentIds.map((expId) => {
                const exp = findExperimentByIdOrSlug(expId);
                return (
                  <HardwareButton
                    key={expId}
                    onClick={() => onLaunchExperiment(expId)}
                    className="text-[11px] py-1 px-2"
                  >
                    <Play className="w-3 h-3" /> {exp ? exp.title : expId}
                  </HardwareButton>
                );
              })}
            </div>

            {(user?.role === 'TEACHER' || user?.role === 'ADMIN') && (
              <HardwareButton onClick={() => void loadRoster(cls)}>
                <Users className="w-3.5 h-3.5" /> Inspect Student Progress Roster
              </HardwareButton>
            )}
          </div>
        ))}
      </div>

      {selectedRoster && (
        <div className="lab-panel p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-sm font-bold">
              Student Roster: {selectedRoster.classroomName}
            </h4>
            <HardwareButton onClick={() => setSelectedRoster(null)}>Close</HardwareButton>
          </div>
          {selectedRoster.students.length === 0 ? (
            <p className="text-xs opacity-75">No students have joined yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-tech text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] opacity-70">
                    <th className="py-2">Student</th>
                    <th className="py-2">Saved Runs</th>
                    <th className="py-2">Latest Experiment</th>
                    <th className="py-2">Last Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRoster.students.map((st) => (
                    <tr key={st.studentId} className="border-b border-[var(--border-subtle)]/50">
                      <td className="py-2">{st.studentName}</td>
                      <td className="py-2 text-[var(--accent-primary)]">{st.runsCount}</td>
                      <td className="py-2">{st.recentExperimentTitle ?? '—'}</td>
                      <td className="py-2">
                        {st.lastActiveAt ? new Date(st.lastActiveAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
