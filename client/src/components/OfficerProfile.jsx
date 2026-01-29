import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Building2, Calendar, Briefcase, ArrowLeft, Loader2, FileText } from 'lucide-react';

const OfficerProfile = ({ officerId, officerName, companyNumber, onBack, cachedFilings }) => {
    const [appointments, setAppointments] = useState([]);
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let isMounted = true;
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            try {
                // Fetch Appointments
                const aptRes = await axios.get(`http://localhost:3000/api/officer/${officerId}/appointments`);
                if (isMounted) {
                    setAppointments(Array.isArray(aptRes.data.items) ? aptRes.data.items : []);
                }

                // Filtering Logic Helper
                const filterDocs = (docs) => {
                    // Robust name matching setup
                    const safeName = officerName.toLowerCase();
                    let surname = '';
                    let forenames = [];
                    if (safeName.includes(',')) {
                        const parts = safeName.split(',');
                        surname = parts[0].trim();
                        forenames = parts.slice(1).join(' ').trim().split(/\s+/).filter(p => p.length >= 1);
                    } else {
                        const parts = safeName.split(/\s+/);
                        if (parts.length > 1) {
                            surname = parts[parts.length - 1];
                            forenames = parts.slice(0, parts.length - 1);
                        } else {
                            surname = safeName;
                        }
                    }

                    return docs.filter(doc => {
                        try {
                            const rawName = doc.description_values?.officer_name;
                            if (!rawName || typeof rawName !== 'string') return false;

                            const docName = rawName.toLowerCase();

                            // 1. Strict Surname Check (Mandatory)
                            if (surname && !docName.includes(surname)) return false;

                            // 2. Forename Check (At least one significant forename part must match)
                            const searchForenames = forenames.filter(f => f.length > 1);
                            if (searchForenames.length > 0) {
                                const hasForenameMatch = searchForenames.some(fn => docName.includes(fn));
                                if (!hasForenameMatch) return false;
                            }

                            return true;
                        } catch (err) {
                            return false;
                        }
                    });
                };

                // Fetch Relevant Documents
                if (companyNumber && officerName && typeof officerName === 'string') {
                    if (cachedFilings && cachedFilings.length > 0) {
                        // USE CACHE if available
                        const relevantDocs = filterDocs(cachedFilings);
                        if (isMounted) setDocuments(relevantDocs);
                    } else {
                        // FETCH RECURSIVELY if no cache
                        let allDocs = [];
                        let startIndex = 0;
                        const itemsPerPage = 100;
                        let hasMore = true;

                        while (hasMore && isMounted) {
                            const docRes = await axios.get(`http://localhost:3000/api/company/${companyNumber}/filing-history`, {
                                params: {
                                    category: 'officers',
                                    start_index: startIndex,
                                    items_per_page: itemsPerPage
                                }
                            });

                            const items = docRes.data.items || [];
                            if (items.length === 0) {
                                hasMore = false;
                            } else {
                                allDocs = [...allDocs, ...items];
                                if (items.length < itemsPerPage) {
                                    hasMore = false;
                                } else {
                                    startIndex += itemsPerPage;
                                    // Polite delay
                                    await new Promise(r => setTimeout(r, 100)); // Faster delay for sub-fetches
                                }
                            }
                        }

                        if (isMounted) {
                            const relevantDocs = filterDocs(allDocs);
                            setDocuments(relevantDocs);
                        }
                    }
                }
            } catch (error) {
                console.error("Failed to fetch officer details:", error);
                if (isMounted) setError("Failed to load officer data.");
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        if (officerId) {
            fetchData();
        }

        return () => { isMounted = false; };
    }, [officerId, companyNumber, officerName]);

    // Format filing description (Ported from FilingHistory.jsx)
    const formatDescription = (filing) => {
        try {
            let title = typeof filing.description === 'string' ? filing.description : 'Document';
            let subtitle = '';
            const values = filing.description_values || {};

            if (title.includes('accounts')) {
                title = 'Accounts';
                if (title.includes('micro-entity')) subtitle = 'Micro-entity';
                else if (title.includes('small')) subtitle = 'Small Company';
                else if (title.includes('full')) subtitle = 'Full Accounts';
                else if (title.includes('dormant')) subtitle = 'Dormant';
                else if (title.includes('group')) subtitle = 'Group';

                if (values.made_up_date) {
                    subtitle += ` made up to ${values.made_up_date}`;
                }
            }
            else if (title.includes('confirmation-statement') || title.includes('annual-return')) {
                title = 'Confirmation Statement';
                if (values.made_up_date) {
                    subtitle = `Made up to ${values.made_up_date}`;
                }
            }
            else if (title.includes('incorporation')) {
                title = 'Incorporation';
                subtitle = 'Company incorporated';
            }
            else if (title.includes('appoint-') || title.includes('appointment-')) {
                title = 'Appointment';
                const person = values.officer_name || 'Officer';
                const role = title.includes('director') ? 'Director' :
                    title.includes('secretary') ? 'Secretary' :
                        title.includes('member') ? 'Member' : 'Officer';

                subtitle = `Appointment of ${person} as a ${role}`;
            }
            else if (title.includes('termination-') || title.includes('resignation-')) {
                title = 'Termination';
                const person = values.officer_name || 'Officer';
                const role = title.includes('director') ? 'Director' :
                    title.includes('secretary') ? 'Secretary' :
                        title.includes('member') ? 'Member' : 'Officer';

                subtitle = `Termination of appointment of ${person} as a ${role}`;
            }
            else if (title.includes('change-person') || title.includes('change-details')) {
                title = 'Change of Details';
                const person = values.officer_name || 'Officer';
                subtitle = `Update for ${person}`;
            }
            else if (title.includes('address')) {
                title = 'Address Change';
                if (values.new_date) subtitle = `Changed on ${values.new_date}`;
            }
            else {
                // Fallback: Clean up kebab-case
                title = title.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            }

            // Return a readable string combining title and key info
            return subtitle ? `${title} - ${subtitle}` : title;
        } catch (e) {
            return 'Document';
        }
    };

    // Safe String Helper
    const safeStr = (str) => (typeof str === 'string' || typeof str === 'number') ? str : '';

    if (error) {
        return (
            <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--danger-color)' }}>{error}</p>
                <button onClick={onBack} className="btn btn-primary" style={{ marginTop: '1rem' }}>Go Back</button>
            </div>
        );
    }

    return (
        <div className="glass-panel animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <button onClick={onBack} className="btn" style={{ padding: '0.5rem', background: 'rgba(255,255,255,0.1)' }}>
                    <ArrowLeft size={20} />
                </button>
                <div>
                    <h2 style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>
                        {safeStr(officerName) || 'Officer'}
                    </h2>
                    <p style={{ color: 'var(--secondary-color)', margin: 0 }}>Officer History</p>
                </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '2rem' }}>
                        <Loader2 className="animate-spin" style={{ margin: '0 auto 1rem' }} />
                        Loading history...
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: '2rem' }}>

                        {/* Relevant Documents Section */}
                        {documents.length > 0 && (
                            <div>
                                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: 'var(--primary-color)' }}>
                                    <FileText size={20} /> Relevant Documents ({documents.length})
                                </h3>
                                <div style={{ display: 'grid', gap: '0.75rem' }}>
                                    {documents.map((doc, i) => (
                                        <div key={i} className="glass-panel" style={{ padding: '1rem', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ fontWeight: 600 }}>{safeStr(formatDescription(doc))}</div>
                                                <div style={{ fontSize: '0.85rem', color: 'var(--secondary-color)' }}>{safeStr(doc.date)}</div>
                                            </div>
                                            {doc.links?.document_metadata && (
                                                <a
                                                    href={`http://localhost:3000/api/document/${doc.links.document_metadata.split('/').pop()}/content`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="btn"
                                                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem', background: 'rgba(255,255,255,0.1)' }}
                                                >
                                                    View PDF
                                                </a>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div>
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                                <Briefcase size={20} /> Appointments ({appointments.length})
                            </h3>
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {appointments.map((apt, i) => (
                                    <div key={i} className="glass-panel" style={{ padding: '1rem', background: 'rgba(30, 41, 59, 0.4)' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                                            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{safeStr(apt.appointed_to?.company_name)}</div>
                                            <span className={`badge ${apt.resigned_on ? 'badge-neutral' : 'badge-success'}`}>
                                                {apt.resigned_on ? 'Resigned' : 'Active'}
                                            </span>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.9rem', color: 'var(--secondary-color)' }}>
                                            <div>
                                                <span style={{ display: 'block', marginBottom: '0.25rem' }}>Role</span>
                                                <span style={{ color: 'var(--text-color)' }}>{safeStr(apt.officer_role)}</span>
                                            </div>
                                            <div>
                                                <span style={{ display: 'block', marginBottom: '0.25rem' }}>Company Number</span>
                                                <span style={{ color: 'var(--text-color)' }}>{safeStr(apt.appointed_to?.company_number)}</span>
                                            </div>
                                            <div>
                                                <span style={{ display: 'block', marginBottom: '0.25rem' }}>Appointed</span>
                                                <span style={{ color: 'var(--text-color)' }}>{safeStr(apt.appointed_on)}</span>
                                            </div>
                                            {apt.resigned_on && (
                                                <div>
                                                    <span style={{ display: 'block', marginBottom: '0.25rem' }}>Resigned</span>
                                                    <span style={{ color: 'var(--text-color)' }}>{safeStr(apt.resigned_on)}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OfficerProfile;
