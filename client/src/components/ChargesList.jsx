import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { saveAs } from 'file-saver';
import { FileText, Download, Filter, Loader2, Gavel, Check, AlertCircle } from 'lucide-react';

const ChargesList = ({ charges, cachedFilings, companyNumber, onFilingsFetched }) => {
    const [downloading, setDownloading] = useState(false);
    const [filings, setFilings] = useState(cachedFilings || []);
    const [loadingFilings, setLoadingFilings] = useState(false);

    // If filings aren't cached, we might want to fetch them to enable the "Download" feature.
    // However, fetching *all* filings just for charges might be heavy if not already done.
    // But the RiskDashboard philosophy so far is "cache everything for instant switching".
    // So let's reuse the logic: if no cache, we trigger a fetch (or we just disable downloads and show a "Load Documents" button?)
    // Better UX: Trigger fetch if missing, so we can link documents.

    useEffect(() => {
        if (cachedFilings) {
            setFilings(cachedFilings);
            setLoadingFilings(false);
        } else if (companyNumber && !loadingFilings && filings.length === 0) {
            // Only fetch if strictly needed and not already loading
            fetchFilings();
        }
    }, [cachedFilings, companyNumber]);

    const fetchFilings = async () => {
        setLoadingFilings(true);
        try {
            // Simple fetch of ALL filings to ensure we find the charge docs
            let allItems = [];
            let startIndex = 0;
            const itemsPerPage = 100;
            let hasMore = true;
            let isMounted = true; // basic check

            while (hasMore) {
                const response = await axios.get(`http://localhost:3000/api/company/${companyNumber}/filing-history`, {
                    params: { start_index: startIndex, items_per_page: itemsPerPage }
                });
                const items = response.data.items || [];
                if (items.length === 0) hasMore = false;
                else {
                    allItems = [...allItems, ...items];
                    if (items.length < itemsPerPage) hasMore = false;
                    else {
                        startIndex += itemsPerPage;
                        await new Promise(r => setTimeout(r, 100));
                    }
                }
            }

            setFilings(allItems);
            if (onFilingsFetched) onFilingsFetched(allItems);
        } catch (err) {
            console.error("Error loading filings for charges:", err);
        } finally {
            setLoadingFilings(false);
        }
    };


    const findChargeDocument = (charge) => {
        if (!filings || filings.length === 0) return null;

        const createdDate = charge.created_on;
        const deliveredDate = charge.delivered_on;

        // Candidates
        const candidates = filings.filter(f => {
            const isChargeDoc = f.category === 'mortgage' || f.description?.toLowerCase().includes('charge') || f.description?.toLowerCase().includes('mortgage');
            if (!isChargeDoc) return false;

            // Check Date (Created OR Delivered)
            if (f.date === createdDate || f.date === deliveredDate) return true;

            return false;
        });

        return candidates.length > 0 ? candidates[0] : null;
    };

    const handleDownload = async (docUrl, fileName) => {
        if (!docUrl) return;
        setDownloading(true);
        try {
            // Extract Document ID
            // docUrl format: https://document-api.company-information.service.gov.uk/document/{id}
            const parts = docUrl.split('/');
            const docId = parts[parts.length - 1];

            // Use correct proxy endpoint
            const proxyUrl = `http://localhost:3000/api/document/${docId}/content`;

            const response = await axios.get(proxyUrl, { responseType: 'blob' });
            saveAs(response.data, `${fileName}.pdf`);
        } catch (error) {
            console.error("Download failed", error);
            alert("Failed to download document.");
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div style={{ display: 'grid', gap: '1.5rem', animation: 'fadeIn 0.5s ease-out' }}>
            <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Gavel className="text-primary" />
                Charges
                <span style={{ fontSize: '1rem', opacity: 0.7, fontWeight: 'normal' }}>({charges.length})</span>
            </h2>

            {charges.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--secondary-color)', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '0.75rem' }}>
                    <Check size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                    <p>No charges found for this company.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                    {charges.map((charge, i) => {
                        const linkedDoc = findChargeDocument(charge);
                        // Improved Title Logic: Use Persons Entitled if available
                        const title = (charge.persons_entitled && charge.persons_entitled.length > 0)
                            ? charge.persons_entitled.map(p => p.name).join(', ')
                            : (charge.classification?.description || 'Registered Charge');

                        return (
                            <div key={i} className="glass-panel" style={{
                                padding: '1.5rem',
                                borderLeft: charge.status === 'outstanding' ? '4px solid var(--warning-color)' : '4px solid var(--success-color)',
                                position: 'relative'
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>

                                    <div style={{ flex: 1, minWidth: '300px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                                            <h3 style={{ fontSize: '1.1rem', fontWeight: '600' }}>
                                                {title}
                                            </h3>
                                            <span className={`badge ${charge.status === 'outstanding' ? 'badge-warning' : 'badge-success'}`}>
                                                {charge.status}
                                            </span>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '0.5rem 1rem', fontSize: '0.9rem', color: 'var(--secondary-color)' }}>
                                            <div style={{ minWidth: '100px' }}>Charge Code:</div>
                                            <div style={{ color: 'var(--text-color)' }}>{charge.charge_code || 'N/A'}</div>

                                            <div>Created:</div>
                                            <div style={{ color: 'var(--text-color)' }}>{charge.created_on}</div>

                                            {charge.delivered_on && (
                                                <>
                                                    <div>Delivered:</div>
                                                    <div style={{ color: 'var(--text-color)' }}>{charge.delivered_on}</div>
                                                </>
                                            )}

                                            {charge.satisfied_on && (
                                                <>
                                                    <div>Satisfied:</div>
                                                    <div style={{ color: 'var(--text-color)' }}>{charge.satisfied_on}</div>
                                                </>
                                            )}
                                        </div>

                                        <div style={{ marginTop: '1rem' }}>
                                            <div style={{ fontSize: '0.85rem', color: 'var(--secondary-color)', marginBottom: '0.25rem' }}>Persons Entitled:</div>
                                            <div style={{ fontWeight: '500' }}>
                                                {charge.persons_entitled?.map(p => p.name).join(', ') || 'None listed'}
                                            </div>
                                        </div>

                                        {/* Particulars */}
                                        {charge.particulars && (
                                            <div style={{ marginTop: '1rem', background: 'rgba(0,0,0,0.2)', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem' }}>
                                                <div style={{ color: 'var(--secondary-color)', marginBottom: '0.25rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Particulars</div>
                                                <div style={{ lineHeight: '1.4' }}>
                                                    {typeof charge.particulars === 'string'
                                                        ? charge.particulars
                                                        : (charge.particulars.description ||
                                                            Object.entries(charge.particulars).map(([k, v]) => <div key={k}>{k.replace(/_/g, ' ')}: {String(v)}</div>))
                                                    }
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Column */}
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                                        {linkedDoc && linkedDoc.links?.document_metadata ? (
                                            <button
                                                onClick={() => handleDownload(linkedDoc.links.document_metadata, `Charge_${charge.charge_code || 'Doc'}`)}
                                                className="btn btn-primary"
                                                disabled={downloading}
                                                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                            >
                                                {downloading ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                                                Download PDF
                                            </button>
                                        ) : (
                                            loadingFilings ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--secondary-color)' }}>
                                                    <Loader2 className="animate-spin" size={14} /> checking docs...
                                                </div>
                                            ) : (
                                                <div style={{ fontSize: '0.85rem', color: 'var(--secondary-color)', fontStyle: 'italic' }}>
                                                    Document not available
                                                </div>
                                            )
                                        )}
                                        {linkedDoc && (
                                            <div style={{ fontSize: '0.75rem', color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                <Check size={12} /> Found {linkedDoc.type} ({linkedDoc.date})
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ChargesList;
