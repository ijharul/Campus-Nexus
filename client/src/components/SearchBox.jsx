import { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Briefcase, Loader2, X, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { AuthContext } from '../contexts/AuthContext';
import { getInitials } from '../utils/sanitizeUrl';

const ROLE_LABELS = {
  student: 'Student',
  alumni: 'Alumni',
  collegeAdmin: 'College Admin',
  superAdmin: 'Super Admin',
};

const SearchBox = () => {
  const { user } = useContext(AuthContext);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ users: [], drives: [] });
  const [searchError, setSearchError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const role = user?.role;
  const canViewDrives = role === 'student' || role === 'collegeAdmin';

  // Debounced search with AbortController to prevent stale race responses
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ users: [], drives: [] });
      setSearchError('');
      setIsOpen(false);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setSearchError('');
      try {
        const { data } = await api.get(
          `/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        setResults({
          users: Array.isArray(data?.users) ? data.users : [],
          drives: Array.isArray(data?.drives) ? data.drives : [],
        });
        setIsOpen(true);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setResults({ users: [], drives: [] });
        setSearchError(
          err?.response?.data?.message || 'Unable to complete search. Please try again.'
        );
        setIsOpen(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Dismiss on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const visibleUsers = Array.isArray(results.users) ? results.users : [];
  const visibleDrives = canViewDrives && Array.isArray(results.drives) ? results.drives : [];
  const hasResults = visibleUsers.length > 0 || visibleDrives.length > 0;

  const handleSelectUser = (targetId) => {
    setIsOpen(false);
    setQuery('');
    if (role === 'superAdmin') {
      navigate('/admin/super/users');
    } else {
      navigate(`/profile/${targetId}`);
    }
  };

  const handleSelectDrive = (driveId) => {
    setIsOpen(false);
    setQuery('');
    if (role === 'collegeAdmin') {
      navigate(`/admin/drives/${driveId}`);
    } else if (role === 'student') {
      navigate('/opportunity-hub');
    }
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500">
          {loading ? (
            <Loader2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="w-4 h-4" aria-hidden="true" />
          )}
        </div>

        <input
          type="search"
          maxLength={60}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim() && setIsOpen(true)}
          aria-label="Search Campus Nexus"
          placeholder={
            canViewDrives
              ? 'Search members, skills, placement drives...'
              : role === 'superAdmin'
                ? 'Search users across institutions...'
                : 'Search alumni, students, skills...'
          }
          className="block w-full pl-9 pr-9 py-2 text-sm rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-transparent focus:border-indigo-500 dark:focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-colors"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSearchError('');
              setIsOpen(false);
            }}
            aria-label="Clear search"
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Results Dropdown */}
      {isOpen && hasResults && (
        <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-50 animate-in fade-in">
          <div className="max-h-96 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
            {visibleUsers.length > 0 && (
              <div className="p-2">
                <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Members
                </p>
                {visibleUsers.map((member) => (
                  <button
                    key={member._id}
                    type="button"
                    onClick={() => handleSelectUser(member._id)}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/50 overflow-hidden shrink-0 flex items-center justify-center text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                      {member.profilePicture ? (
                        <img
                          src={member.profilePicture}
                          alt={member.name || 'Member avatar'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getInitials(member.name)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {member.name || 'Unnamed member'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {member.currentRole || ROLE_LABELS[member.role] || member.role || 'Member'}
                        {member.company ? ` at ${member.company}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {visibleDrives.length > 0 && (
              <div className="p-2">
                <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Placement Drives
                </p>
                {visibleDrives.map((drive) => (
                  <button
                    key={drive._id}
                    type="button"
                    onClick={() => handleSelectDrive(drive._id)}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {drive.companyName || 'Placement Drive'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {drive.role || 'Open position'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search Error State */}
      {isOpen && searchError && !loading && (
        <div
          role="alert"
          className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl p-4 shadow-lg z-50 flex items-center gap-2.5 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Empty Search State */}
      {isOpen && query.trim() && !hasResults && !loading && !searchError && (
        <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center shadow-lg z-50">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No results found for &ldquo;{query.trim()}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
};

export default SearchBox;
