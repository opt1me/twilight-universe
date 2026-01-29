import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Search, ShieldCheck, Loader2, FileSpreadsheet, List, X, Plus, Info, Download, Building2, User } from 'lucide-react';
import CompanyCard from './components/CompanyCard';
import DirectorCard from './components/DirectorCard';
import RiskDashboard from './components/RiskDashboard';
import OfficerProfile from './components/OfficerProfile';
import './index.css';

function App() {
  const [mode, setMode] = useState('single'); // 'single' or 'bulk'
  const [searchType, setSearchType] = useState('company'); // 'company' or 'officer'
  const [query, setQuery] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [bulkList, setBulkList] = useState([]);
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [selectedOfficer, setSelectedOfficer] = useState(null);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkTotal, setBulkTotal] = useState(0);
  const searchRef = useRef(null);

  // Debounced search for suggestions
  useEffect(() => {
    if (mode !== 'single') return;
    const delayDebounceFn = setTimeout(async () => {
      if (query.length > 2) {
        try {
          // Use correct endpoint based on search type
          const endpoint = searchType === 'company' ? '/api/search' : '/api/search/officers';
          const response = await axios.get(`http://localhost:3000${endpoint}?q=${query}`);
          setSuggestions(response.data.items || []);
          setShowSuggestions(true);
        } catch (error) {
          console.error("Suggestion fetch failed:", error);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [query, mode, searchType]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;

    setSearching(true);
    setShowSuggestions(false);
    try {
      const endpoint = searchType === 'company' ? '/api/search' : '/api/search/officers';
      const response = await axios.get(`http://localhost:3000${endpoint}?q=${query}`);
      setResults(response.data.items || []);
    } catch (error) {
      console.error("Search failed:", error);
    } finally {
      setSearching(false);
    }
  };

  const handleSuggestionClick = (item) => {
    setQuery(item.title || item.company_name);
    setShowSuggestions(false);

    if (searchType === 'company') {
      setSelectedCompany(item);
    } else {
      // For officer, we need to extract ID and show profile
      const id = item.links?.self?.split('/')[2];
      setSelectedOfficer({ ...item, id });
    }
    setResults([item]);
  };

  // Smart Bulk Input Handling (Only for Companies for now)
  const handleBulkInputChange = (e) => {
    const val = e.target.value;
    setBulkInput(val);
    if (val.includes('\n') || val.includes(',')) {
      const newItems = val.split(/[\n,]+/).map(s => s.trim()).filter(s => s);
      if (newItems.length > 0) {
        setBulkList(prev => [...prev, ...newItems]);
        setBulkInput('');
      }
    }
  };

  const handleBulkInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (bulkInput.trim()) {
        setBulkList(prev => [...prev, bulkInput.trim()]);
        setBulkInput('');
      }
    }
  };

  const removeBulkItem = (index) => {
    setBulkList(prev => prev.filter((_, i) => i !== index));
  };

  const handleBulkSearch = async () => {
    const queries = [...bulkList, bulkInput.trim()].filter(q => q);
    if (queries.length === 0) return;

    setSearching(true);
    setResults([]);
    setBulkTotal(queries.length);
    setBulkProgress(0);

    const newResults = [];

    for (let i = 0; i < queries.length; i++) {
      const q = queries[i];
      try {
        const searchRes = await axios.get(`http://localhost:3000/api/search?q=${q}`);
        const bestMatch = searchRes.data.items?.[0];

        if (bestMatch) {
          const [profileRes, officersRes, insolvencyRes, chargesRes] = await Promise.all([
            axios.get(`http://localhost:3000/api/company/${bestMatch.company_number}`),
            axios.get(`http://localhost:3000/api/company/${bestMatch.company_number}/officers`),
            axios.get(`http://localhost:3000/api/company/${bestMatch.company_number}/insolvency`),
            axios.get(`http://localhost:3000/api/company/${bestMatch.company_number}/charges`)
          ]);

          newResults.push({
            ...bestMatch,
            fullProfile: profileRes.data,
            officers: officersRes.data.items || [],
            insolvency: insolvencyRes.data,
            charges: chargesRes.data.items || []
          });
        }
      } catch (error) {
        console.error(`Failed to fetch for ${q}`, error);
      }
      setBulkProgress(i + 1);
    }

    setResults(newResults);
    setSearching(false);
  };

  const exportToCSV = () => {
    if (results.length === 0) return;

    const headers = [
      "Company Name", "Company Number", "Status", "Incorporation Date",
      "Address Line 1", "Address Line 2", "Locality", "Postal Code", "Country",
      "SIC Codes",
      "Active Directors Count", "Active Directors",
      "Resigned Directors",
      "Outstanding Charges Count", "Outstanding Charges Details",
      "Insolvency Cases Count"
    ];

    const rows = results.map(r => {
      const p = r.fullProfile || r;
      const addr = p.registered_office_address || {};

      const activeDirectors = (r.officers || []).filter(o => !o.resigned_on);
      const resignedDirectors = (r.officers || []).filter(o => o.resigned_on);
      const outstandingCharges = (r.charges || []).filter(c => c.status === 'outstanding');
      const insolvencyCases = r.insolvency?.cases || [];

      return [
        `"${(p.company_name || '').replace(/"/g, '""')}"`,
        `"${p.company_number || ''}"`,
        `"${p.company_status || ''}"`,
        `"${p.date_of_creation || ''}"`,
        `"${(addr.address_line_1 || '').replace(/"/g, '""')}"`,
        `"${(addr.address_line_2 || '').replace(/"/g, '""')}"`,
        `"${(addr.locality || '').replace(/"/g, '""')}"`,
        `"${(addr.postal_code || '').replace(/"/g, '""')}"`,
        `"${(addr.country || '').replace(/"/g, '""')}"`,
        `"${(p.sic_codes || []).join(', ')}"`,
        activeDirectors.length,
        `"${activeDirectors.map(d => d.name).slice(0, 5).join('; ')}"`,
        `"${resignedDirectors.map(d => d.name).slice(0, 5).join('; ')}"`,
        outstandingCharges.length,
        `"${outstandingCharges.map(c => `${c.classification?.description || 'Charge'} (${c.created_on})`).join('; ')}"`,
        insolvencyCases.length
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `company_risk_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container">
      <header style={{ textAlign: 'center', marginBottom: '3rem', paddingTop: '2rem' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.75rem',
          marginBottom: '1.5rem', padding: '0.5rem 1rem',
          background: 'rgba(59, 130, 246, 0.1)', borderRadius: '999px',
          color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.2)'
        }}>
          <ShieldCheck size={20} />
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Credit Risk Intelligence</span>
        </div>
        <h1 style={{ fontSize: '3.5rem', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '1rem' }}>
          Verify Business Trust
        </h1>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '2rem' }}>
          <div className="toggle-group">
            <button
              className={`toggle-btn ${mode === 'single' ? 'active' : ''}`}
              onClick={() => setMode('single')}
            >
              <Search size={18} /> Single Search
            </button>
            <button
              className={`toggle-btn ${mode === 'bulk' ? 'active' : ''}`}
              onClick={() => setMode('bulk')}
            >
              <List size={18} /> Bulk Search
            </button>
          </div>
        </div>
      </header>

      <div style={{ maxWidth: '800px', margin: '0 auto 2rem auto', position: 'relative' }} ref={searchRef}>

        {mode === 'single' ? (
          <>
            {/* Search Type Toggles */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
              <div className="toggle-group">
                <button
                  onClick={() => setSearchType('company')}
                  className={`toggle-btn ${searchType === 'company' ? 'active' : ''}`}
                >
                  <Building2 size={18} /> Companies
                </button>
                <button
                  onClick={() => setSearchType('officer')}
                  className={`toggle-btn ${searchType === 'officer' ? 'active' : ''}`}
                >
                  <User size={18} /> Directors
                </button>
              </div>
            </div>

            <form onSubmit={handleSearch} className="input-group">
              <Search style={{ position: 'absolute', left: '1rem', color: 'var(--secondary-color)' }} />
              <input
                type="text"
                className="input-field"
                placeholder={searchType === 'company' ? "Search by company name or number..." : "Search by director name..."}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => query.length > 2 && setShowSuggestions(true)}
              />
              <button type="submit" className="btn btn-primary" style={{ position: 'absolute', right: '0.5rem', padding: '0.5rem 1.5rem' }}>
                {searching ? <Loader2 className="animate-spin" size={20} /> : 'Search'}
              </button>

              {showSuggestions && suggestions.length > 0 && (
                <div className="glass-panel" style={{
                  position: 'absolute', top: '100%', left: 0, right: 0,
                  marginTop: '0.5rem', maxHeight: '300px', overflowY: 'auto',
                  zIndex: 50, padding: '0.5rem', borderRadius: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.95)'
                }}>
                  {suggestions.map((item, i) => (
                    <div
                      key={i}
                      onClick={() => handleSuggestionClick(item)}
                      style={{
                        padding: '0.75rem 1rem', cursor: 'pointer',
                        borderRadius: '0.5rem', transition: 'background 0.2s',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <div>
                        <div style={{ fontWeight: 500 }}>{item.title || item.company_name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--secondary-color)' }}>
                          {searchType === 'company' ? `#${item.company_number}` : item.address_snippet}
                        </div>
                      </div>
                      {searchType === 'company' && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--secondary-color)' }}>
                          {item.company_status}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </form>
          </>
        ) : (
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <p style={{ marginBottom: '1rem', color: 'var(--secondary-color)' }}>
              Add companies to search (type and press Enter, or paste a list).
            </p>

            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem',
              padding: '0.5rem', background: 'rgba(15, 23, 42, 0.6)', borderRadius: '0.75rem',
              border: '1px solid var(--glass-border)', minHeight: '50px'
            }}>
              {bulkList.map((item, index) => (
                <span key={index} className="badge badge-neutral" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem' }}>
                  {item}
                  <X size={14} style={{ cursor: 'pointer' }} onClick={() => removeBulkItem(index)} />
                </span>
              ))}
              <input
                type="text"
                value={bulkInput}
                onChange={handleBulkInputChange}
                onKeyDown={handleBulkInputKeyDown}
                placeholder={bulkList.length === 0 ? "Paste list or type name..." : ""}
                style={{
                  background: 'transparent', border: 'none', color: 'white',
                  flex: 1, minWidth: '150px', outline: 'none', padding: '0.5rem'
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
              <div style={{ color: 'var(--secondary-color)', fontSize: '0.9rem' }}>
                {searching && `Processing ${bulkProgress} / ${bulkTotal}...`}
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={handleBulkSearch} className="btn btn-primary" disabled={searching || (bulkList.length === 0 && !bulkInput.trim())}>
                  {searching ? <Loader2 className="animate-spin" size={20} /> : 'Run Bulk Search'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Results Actions Bar */}
      {results.length > 0 && searchType === 'company' && (
        <div style={{ maxWidth: '1200px', margin: '0 auto 2rem auto', display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={exportToCSV}
            className="btn"
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: 'white',
              padding: '0.75rem 2rem',
              fontSize: '1rem',
              borderRadius: '9999px',
              boxShadow: '0 4px 6px -1px rgba(16, 185, 129, 0.3), 0 2px 4px -1px rgba(16, 185, 129, 0.1)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              border: '1px solid rgba(255,255,255,0.1)'
            }}
          >
            <Download size={20} /> Export Detailed Report (CSV)
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
        {results.map((item, i) => (
          searchType === 'company' ? (
            <CompanyCard
              key={item.company_number || i}
              company={item}
              onClick={setSelectedCompany}
            />
          ) : (
            <DirectorCard
              key={i}
              officer={item}
              onClick={(officer) => setSelectedOfficer(officer)}
            />
          )
        ))}
      </div>

      {selectedCompany && (
        <RiskDashboard
          company={selectedCompany}
          onClose={() => setSelectedCompany(null)}
        />
      )}

      {selectedOfficer && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(8px)',
          zIndex: 100, display: 'flex', justifyContent: 'center', alignItems: 'center',
          padding: '2rem'
        }}>
          <div className="glass-panel animate-fade-in" style={{
            width: '100%', maxWidth: '900px', height: '90vh',
            position: 'relative', overflow: 'hidden',
            background: '#0f172a', border: '1px solid var(--glass-border)',
            display: 'flex', flexDirection: 'column'
          }}>
            <button
              onClick={() => setSelectedOfficer(null)}
              style={{
                position: 'absolute', top: '1.5rem', right: '1.5rem',
                background: 'transparent', border: 'none', color: 'var(--secondary-color)',
                cursor: 'pointer', zIndex: 20
              }}
            >
              <X size={24} />
            </button>
            <OfficerProfile
              officerId={selectedOfficer.id}
              officerName={selectedOfficer.title}
              onBack={() => setSelectedOfficer(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
