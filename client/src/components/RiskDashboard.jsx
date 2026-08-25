import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  User,
  ShieldAlert,
  Gavel,
  FileText,
  X,
  Building,
  Calendar,
  MapPin,
  ChevronRight,
  Copy,
  Check,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import OfficerProfile from './OfficerProfile';
import FilingHistory from './FilingHistory';
import ChargesList from './ChargesList';
import ErrorBoundary from './ErrorBoundary';

const CopyButton = ({ text, label = '', style = {} }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="btn"
      style={{
        padding: '0.25rem',
        background: 'transparent',
        border: 'none',
        color: copied ? 'var(--success-color)' : 'var(--secondary-color)',
        cursor: 'pointer',
        ...style,
      }}
      title={label ? `Copy ${label}` : 'Copy'}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
};

const RiskDashboard = ({ company: initialCompany, onClose }) => {
  const [company, setCompany] = useState(initialCompany);
  const [officers, setOfficers] = useState([]);
  const [insolvency, setInsolvency] = useState(null);
  const [charges, setCharges] = useState([]);
  const [loading, setLoading] = useState(true);

  // Navigation State
  const [currentView, setCurrentView] = useState('company'); // 'company' or 'officer'
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' or 'filings'
  const [selectedOfficer, setSelectedOfficer] = useState(null);
  const [allFilings, setAllFilings] = useState(null); // Shared Filings Cache
  const [showAllOfficers, setShowAllOfficers] = useState(false); // Toggle for officer list

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const profileRes = await axios.get(`/api/company/${initialCompany.company_number}`);
        setCompany(profileRes.data);

        const [officersRes, insolvencyRes, chargesRes] = await Promise.all([
          axios.get(`/api/company/${initialCompany.company_number}/officers`),
          axios.get(`/api/company/${initialCompany.company_number}/insolvency`),
          axios.get(`/api/company/${initialCompany.company_number}/charges`),
        ]);

        setOfficers(officersRes.data.items || []);
        setInsolvency(insolvencyRes.data.cases ? insolvencyRes.data : null);
        setCharges(chargesRes.data.items || []);
      } catch (error) {
        console.error('Error fetching details:', error);
      } finally {
        setLoading(false);
      }
    };

    if (initialCompany) {
      fetchData();
    }
  }, [initialCompany]);

  const handleOfficerClick = (officer) => {
    if (officer.links && officer.links.officer && officer.links.officer.appointments) {
      const parts = officer.links.officer.appointments.split('/');
      const id = parts[2];
      setSelectedOfficer({ ...officer, id });
      setCurrentView('officer');
    }
  };

  if (!company) return null;

  const name = company.company_name || company.title;
  const address = company.registered_office_address
    ? `${company.registered_office_address.address_line_1}, ${company.registered_office_address.locality} ${company.registered_office_address.postal_code || ''}`
    : company.address_snippet;

  // Formatters for bulk copy
  const getOfficersList = () => officers.map((o) => `${o.name} (${o.officer_role})`).join('\n');
  const getChargesList = () =>
    charges
      .map((c) => `${c.classification?.description || 'Charge'} - ${c.status} (${c.created_on})`)
      .join('\n');

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(15, 23, 42, 0.8)',
        backdropFilter: 'blur(8px)',
        zIndex: 100,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '2rem',
      }}
    >
      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '900px',
          height: '90vh',
          position: 'relative',
          overflow: 'hidden',
          background: '#0f172a',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '1.5rem',
            right: '1.5rem',
            background: 'transparent',
            border: 'none',
            color: 'var(--secondary-color)',
            cursor: 'pointer',
            zIndex: 20,
          }}
        >
          <X size={24} />
        </button>

        {currentView === 'officer' && selectedOfficer ? (
          <OfficerProfile
            officerId={selectedOfficer.id}
            officerName={selectedOfficer.name}
            companyNumber={company.company_number}
            onBack={() => setCurrentView('company')}
            cachedFilings={allFilings} // Pass cache
          />
        ) : (
          <div style={{ overflowY: 'auto', padding: '2rem', height: '100%' }}>
            <div
              style={{
                marginBottom: '1rem',
                borderBottom: '1px solid var(--glass-border)',
                paddingBottom: '1rem',
                paddingRight: '2rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{name}</h2>
                <CopyButton text={name} label="Company Name" />
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '1rem',
                  color: 'var(--secondary-color)',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  marginBottom: '1rem',
                }}
              >
                <span
                  className="badge badge-neutral"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  #{company.company_number}
                  <CopyButton text={company.company_number} label="Number" />
                </span>
                <span
                  className={`badge ${company.company_status === 'active' ? 'badge-success' : 'badge-danger'}`}
                  style={{ textTransform: 'capitalize' }}
                >
                  {company.company_status}
                </span>
                {company.type && <span className="badge badge-neutral">{company.type}</span>}
                <a
                  href={`https://find-and-update.company-information.service.gov.uk/company/${company.company_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.85rem',
                    color: '#60a5fa',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.2)',
                    textDecoration: 'none',
                    padding: '0.3rem 0.6rem',
                  }}
                >
                  <ExternalLink size={14} /> View on Companies House
                </a>
              </div>

              {/* Risk Assessment Summary */}
              <div
                style={{
                  display: 'flex',
                  gap: '1.5rem',
                  marginBottom: '1.5rem',
                  padding: '1rem',
                  background: 'rgba(15, 23, 42, 0.5)',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--glass-border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: '120px' }}>
                  <div
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--secondary-color)',
                      marginBottom: '0.25rem',
                    }}
                  >
                    Risk Level
                  </div>
                  <div
                    style={{
                      fontWeight: 'bold',
                      color:
                        insolvency?.cases?.length > 0 || company.company_status !== 'active'
                          ? 'var(--danger-color)'
                          : charges.some((c) => c.status === 'outstanding')
                            ? 'var(--warning-color)'
                            : 'var(--success-color)',
                    }}
                  >
                    {insolvency?.cases?.length > 0 || company.company_status !== 'active'
                      ? 'HIGH RISK'
                      : charges.some((c) => c.status === 'outstanding')
                        ? 'MEDIUM RISK'
                        : 'LOW RISK'}
                  </div>
                </div>
                <div style={{ width: '1px', background: 'var(--glass-border)' }}></div>
                <div>
                  <div
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--secondary-color)',
                      marginBottom: '0.25rem',
                    }}
                  >
                    Insolvency
                  </div>
                  <div style={{ fontWeight: 600 }}>{insolvency?.cases?.length || 0} Cases</div>
                </div>
                <div>
                  <div
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--secondary-color)',
                      marginBottom: '0.25rem',
                    }}
                  >
                    Outstanding Charges
                  </div>
                  <div style={{ fontWeight: 600 }}>
                    {charges.filter((c) => c.status === 'outstanding').length}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div className="toggle-group" style={{ flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setActiveTab('overview')}
                    className={`toggle-btn ${activeTab === 'overview' ? 'active' : ''}`}
                  >
                    Overview
                  </button>
                  <button
                    onClick={() => setActiveTab('filings')}
                    className={`toggle-btn ${activeTab === 'filings' ? 'active' : ''}`}
                  >
                    Filing History
                  </button>
                  <button
                    onClick={() => setActiveTab('charges')}
                    className={`toggle-btn ${activeTab === 'charges' ? 'active' : ''}`}
                  >
                    Charges ({charges.length})
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div
                style={{ textAlign: 'center', padding: '4rem', color: 'var(--secondary-color)' }}
              >
                <Loader2 className="animate-spin" style={{ margin: '0 auto 1rem' }} />
                Loading comprehensive risk data...
              </div>
            ) : (
              <>
                {activeTab === 'filings' ? (
                  <FilingHistory
                    companyNumber={company.company_number}
                    cachedFilings={allFilings}
                    onFilingsFetched={setAllFilings}
                  />
                ) : activeTab === 'charges' ? (
                  <ErrorBoundary>
                    <h3
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <FileText size={20} /> Charges ({charges.length})
                      {charges.length > 0 && (
                        <CopyButton text={getChargesList()} label="All Charges" />
                      )}
                    </h3>
                    <ChargesList
                      charges={charges}
                      companyNumber={company.company_number}
                      cachedFilings={allFilings}
                      onFilingsFetched={setAllFilings}
                    />
                  </ErrorBoundary>
                ) : (
                  <div style={{ display: 'grid', gap: '2rem' }}>
                    {/* Company Details Grid */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '1rem',
                      }}
                    >
                      <div
                        className="glass-panel"
                        style={{ padding: '1rem', background: 'rgba(30, 41, 59, 0.4)' }}
                      >
                        <div
                          style={{
                            color: 'var(--secondary-color)',
                            marginBottom: '0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <Calendar size={16} /> Incorporated
                          <CopyButton text={company.date_of_creation} label="Incorporation Date" />
                        </div>
                        <div>{company.date_of_creation}</div>
                      </div>
                      <div
                        className="glass-panel"
                        style={{ padding: '1rem', background: 'rgba(30, 41, 59, 0.4)' }}
                      >
                        <div
                          style={{
                            color: 'var(--secondary-color)',
                            marginBottom: '0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <MapPin size={16} /> Address
                          <CopyButton text={address} label="Address" />
                        </div>
                        <div style={{ fontSize: '0.9rem' }}>{address}</div>
                      </div>
                      <div
                        className="glass-panel"
                        style={{ padding: '1rem', background: 'rgba(30, 41, 59, 0.4)' }}
                      >
                        <div
                          style={{
                            color: 'var(--secondary-color)',
                            marginBottom: '0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <FileText size={16} /> SIC Codes
                          <CopyButton
                            text={(company.sic_codes || []).join(', ')}
                            label="SIC Codes"
                          />
                        </div>
                        <div style={{ fontSize: '0.9rem' }}>
                          {company.sic_codes?.map((code) => <div key={code}>{code}</div>) || 'N/A'}
                        </div>
                      </div>
                    </div>

                    {/* Insolvency Section - High Risk */}
                    {insolvency && insolvency.cases && insolvency.cases.length > 0 && (
                      <div
                        style={{
                          border: '1px solid var(--danger-color)',
                          borderRadius: '0.75rem',
                          padding: '1.5rem',
                          background: 'rgba(239, 68, 68, 0.1)',
                        }}
                      >
                        <h3
                          style={{
                            color: '#f87171',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <ShieldAlert /> Insolvency History
                        </h3>
                        {insolvency.cases.map((c, i) => (
                          <div
                            key={i}
                            style={{
                              marginTop: '1rem',
                              paddingLeft: '1rem',
                              borderLeft: '2px solid var(--danger-color)',
                            }}
                          >
                            <p style={{ fontWeight: 'bold' }}>{c.type}</p>
                            <p style={{ fontSize: '0.9rem', opacity: 0.8 }}>Date: {c.date}</p>
                            {c.practitioners &&
                              c.practitioners.map((p, j) => (
                                <p key={j} style={{ fontSize: '0.9rem' }}>
                                  Practitioner: {p.name} ({p.role})
                                </p>
                              ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Officers Section */}
                    <div>
                      <h3
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '1rem',
                        }}
                      >
                        <User size={20} /> Officers ({officers.length})
                        {officers.length > 0 && (
                          <CopyButton text={getOfficersList()} label="All Officers" />
                        )}
                      </h3>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                          gap: '1rem',
                        }}
                      >
                        {(showAllOfficers ? officers : officers.slice(0, 12)).map((officer, i) => (
                          <div
                            key={i}
                            className="glass-panel officer-card"
                            style={{ padding: '1rem', cursor: 'pointer', transition: 'all 0.2s' }}
                            onClick={() => handleOfficerClick(officer)}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)')
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = 'rgba(30, 41, 59, 0.7)')
                            }
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                              }}
                            >
                              <p style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                                {officer.name}
                              </p>
                              <ChevronRight size={16} color="var(--secondary-color)" />
                            </div>
                            <p
                              style={{
                                fontSize: '0.85rem',
                                color: 'var(--secondary-color)',
                                textTransform: 'capitalize',
                                marginBottom: '0.5rem',
                              }}
                            >
                              {officer.officer_role}
                            </p>

                            {/* More Officer Details */}
                            <div
                              style={{
                                fontSize: '0.8rem',
                                color: 'var(--secondary-color)',
                                display: 'grid',
                                gap: '0.25rem',
                              }}
                            >
                              {officer.nationality && <div>Nationality: {officer.nationality}</div>}
                              {officer.country_of_residence && (
                                <div>Residence: {officer.country_of_residence}</div>
                              )}
                              {officer.occupation && <div>Occupation: {officer.occupation}</div>}
                              {officer.date_of_birth && (
                                <div>
                                  Born: {officer.date_of_birth.year}{' '}
                                  {officer.date_of_birth.month
                                    ? `-${officer.date_of_birth.month}`
                                    : ''}
                                </div>
                              )}
                            </div>

                            {officer.resigned_on ? (
                              <span
                                className="badge badge-neutral"
                                style={{ marginTop: '0.75rem', display: 'inline-block' }}
                              >
                                Resigned {officer.resigned_on}
                              </span>
                            ) : (
                              <span
                                className="badge badge-success"
                                style={{ marginTop: '0.75rem', display: 'inline-block' }}
                              >
                                Active
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      {officers.length > 12 && (
                        <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                          <button
                            onClick={() => setShowAllOfficers(!showAllOfficers)}
                            className="btn"
                            style={{
                              background: 'rgba(255,255,255,0.1)',
                              color: 'var(--primary-color)',
                            }}
                          >
                            {showAllOfficers
                              ? 'Show Less'
                              : `Show All (+${officers.length - 12} more)`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RiskDashboard;
