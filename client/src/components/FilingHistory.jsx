import React, { useEffect, useState } from 'react';
import axios from 'axios';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { FileText, Download, Filter, Loader2, AlertCircle, Calendar, CheckSquare, Square, File } from 'lucide-react';

const FilingHistory = ({ companyNumber, cachedFilings, onFilingsFetched }) => {
    const [filings, setFilings] = useState(cachedFilings || []);
    const [loading, setLoading] = useState(!cachedFilings);
    const [loadingCount, setLoadingCount] = useState(0);
    const [filter, setFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [downloading, setDownloading] = useState(false);

    useEffect(() => {
        // If we have cached filings, don't fetch unless we need to (e.g. initial load logic)
        if (cachedFilings && cachedFilings.length > 0) {
            setFilings(cachedFilings);
            setLoading(false);
            return;
        }

        let isMounted = true;
        const controller = new AbortController();

        const fetchFilings = async () => {
            setLoading(true);
            setLoadingCount(0);
            setFilings([]);

            let allItems = [];
            let startIndex = 0;
            const itemsPerPage = 100;
            let hasMore = true;

            try {
                while (hasMore && isMounted) {
                    const response = await axios.get(`/api/company/${companyNumber}/filing-history`, {
                        params: {
                            // Fetch everything purely for cache initially? 
                            // Actually, let's fetch 'all' (default filter) if we want to cache everything.
                            // But user might have selected a filter. 
                            // Strategy: Always fetch *everything* (no category param) if we want a robust cache, 
                            // then filter locally? 
                            // The current logic passes 'filter' to API.
                            // If we want a shared cache, we should fetch ALL.
                            category: '', // FORCE fetch all for cache
                            start_index: startIndex,
                            items_per_page: itemsPerPage
                        },
                        signal: controller.signal
                    });

                    const items = response.data.items || [];
                    if (items.length === 0) {
                        hasMore = false;
                    } else {
                        allItems = [...allItems, ...items];
                        if (isMounted) {
                            setFilings([...allItems]);
                            setLoadingCount(allItems.length);
                        }

                        if (items.length < itemsPerPage) {
                            hasMore = false;
                        } else {
                            startIndex += itemsPerPage;
                            // Polite delay between requests
                            await new Promise(r => setTimeout(r, 200));
                        }
                    }
                }
                if (isMounted) {
                    setSelectedIds(new Set());
                    // Update the shared cache
                    if (onFilingsFetched) onFilingsFetched(allItems);
                }
            } catch (error) {
                if (axios.isCancel(error)) {
                    console.log('Request canceled');
                } else {
                    console.error("Failed to fetch filing history:", error);
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        if (companyNumber) {
            fetchFilings();
        }

        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [companyNumber, cachedFilings]); // Removed filter from dependancy array since we fetch all + client filter now? 
    // Wait - if I remove filter from dependency, I need to implement basic client-side filtering 
    // or else functionality breaks. The original code used API filtering.
    // Changing to client-side filtering for 'categories' is safer for caching.

    // Let's implement client-side filtering in the render loop instead of API params.
    // The render loop already does search filtering. I'll add category filtering there.

    const handleDownload = async (documentUrl, fileName) => {
        if (!documentUrl) return;
        const parts = documentUrl.split('/');
        const docId = parts[parts.length - 1];

        try {
            const link = document.createElement('a');
            link.href = `/api/document/${docId}/content`;
            link.setAttribute('download', fileName || 'document.pdf');
            link.setAttribute('target', '_blank');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (e) {
            console.error("Download failed", e);
            alert("Failed to initiate download.");
        }
    };

    const toggleSelection = (id) => {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedIds(newSelected);
    };

    // Memoize or compute filtered filings
    const filteredFilings = filings.filter(f => {
        // Category Filter
        if (filter && f.category !== filter) return false;

        // Search Query Filter
        if (!searchQuery) return true;

        // We need to generate info for search matching, which might be expensive on huge lists
        // But for client side 100-500 items it's fine.
        const info = formatFiling(f);
        const q = searchQuery.toLowerCase();
        return info.title.toLowerCase().includes(q) ||
            info.subtitle.toLowerCase().includes(q) ||
            (f.description && f.description.toLowerCase().includes(q));
    });

    const toggleSelectAll = () => {
        // Check if all *visible* (filtered) filings with docs are selected
        const visibleDocs = filteredFilings.filter(f => f.links?.document_metadata);

        if (visibleDocs.length === 0) return;

        const allVisibleSelected = visibleDocs.every(f => selectedIds.has(f.transaction_id));

        if (allVisibleSelected) {
            // Unselect all visible
            const newSelected = new Set(selectedIds);
            visibleDocs.forEach(f => newSelected.delete(f.transaction_id));
            setSelectedIds(newSelected);
        } else {
            // Select all visible
            const newSelected = new Set(selectedIds);
            visibleDocs.forEach(f => newSelected.add(f.transaction_id));
            setSelectedIds(newSelected);
        }
    };

    const handleBulkDownload = async () => {
        if (selectedIds.size === 0) return;
        setDownloading(true);

        try {
            const zip = new JSZip();
            const folder = zip.folder(`filings_${companyNumber}`);

            // Only download validation against *all* filings to ensure we catch selected ones even if hidden now?
            // Actually usually we download what is selected.
            const selectedFilings = filings.filter(f => selectedIds.has(f.transaction_id));
            let count = 0;

            // Fetch all documents
            await Promise.all(selectedFilings.map(async (filing) => {
                if (!filing.links?.document_metadata) return;

                const parts = filing.links.document_metadata.split('/');
                const docId = parts[parts.length - 1];
                const fileName = `${filing.date}_${filing.category || 'document'}_${filing.transaction_id}.pdf`;

                try {
                    const response = await axios.get(`/api/document/${docId}/content`, {
                        responseType: 'blob'
                    });
                    folder.file(fileName, response.data);
                    count++;
                } catch (e) {
                    console.error(`Failed to download ${fileName}`, e);
                    folder.file(`${fileName}.txt`, "Failed to download this document.");
                }
            }));

            if (count > 0) {
                const content = await zip.generateAsync({ type: "blob" });
                saveAs(content, `company_${companyNumber}_filings.zip`);
            } else {
                alert("No documents could be downloaded.");
            }

        } catch (e) {
            console.error("Bulk download failed", e);
            alert("Failed to generate zip file.");
        } finally {
            setDownloading(false);
        }
    };

    const formatFiling = (filing) => {
        let title = filing.description || 'Document';
        let subtitle = '';
        let tags = [];
        const values = filing.description_values || {};

        // Helper to format date
        const formatDate = (d) => d;

        if (title.includes('accounts')) {
            title = 'Accounts';
            if (title.includes('micro-entity')) subtitle = 'Micro-entity';
            else if (title.includes('small')) subtitle = 'Small Company';
            else if (title.includes('full')) subtitle = 'Full Accounts';
            else if (title.includes('dormant')) subtitle = 'Dormant';
            else if (title.includes('group')) subtitle = 'Group';
            else if (title.includes('audit')) subtitle = 'Audit Exemption';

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
            const date = values.appointment_date;
            const role = title.includes('director') ? 'Director' :
                title.includes('secretary') ? 'Secretary' :
                    title.includes('member') ? 'Member' : 'Officer';

            subtitle = `Appointment of ${person} as a ${role}`;
            if (date) subtitle += ` on ${date}`;
        }
        else if (title.includes('termination-') || title.includes('resignation-')) {
            title = 'Termination';
            const person = values.officer_name || 'Officer';
            const date = values.termination_date || values.resignation_date;
            const role = title.includes('director') ? 'Director' :
                title.includes('secretary') ? 'Secretary' :
                    title.includes('member') ? 'Member' : 'Officer';

            subtitle = `Termination of appointment of ${person} as a ${role}`;
            if (date) subtitle += ` on ${date}`;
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
        else if (title.includes('capital')) {
            title = 'Capital';
            if (values.date) subtitle = `Statement of capital on ${values.date}`;
            if (values.capital_figure) subtitle += ` (${values.capital_currency}${values.capital_figure})`;
        }
        else if (title.includes('charge')) {
            if (title.includes('registration')) title = 'Charge Registered';
            else if (title.includes('satisfaction')) title = 'Charge Satisfied';
            else title = 'Charge';

            if (values.charge_number) subtitle = `Charge code ${values.charge_number}`;
            if (values.creation_date) subtitle += ` created on ${values.creation_date}`;
        }
        else if (title === 'legacy') {
            title = 'Legacy Document';
            subtitle = filing.description;
        }
        else {
            // Fallback: Clean up kebab-case
            title = title.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            if (values.officer_name) subtitle = values.officer_name;
        }

        // Add tags for key dates if not already in subtitle
        if (values.made_up_date && !subtitle.includes(values.made_up_date)) {
            tags.push({ label: `Period: ${values.made_up_date}`, color: 'blue' });
        }

        return { title, subtitle, tags };
    };

    const categories = [
        { id: '', label: 'All' },
        { id: 'accounts', label: 'Accounts' },
        { id: 'confirmation-statement', label: 'Confirmation Statements' },
        { id: 'officers', label: 'Officers' },
        { id: 'mortgage', label: 'Charges' }
    ];

    // Check if all visible docs are selected for the checkbox state
    const visibleDocs = filteredFilings.filter(f => f.links?.document_metadata);
    const isAllVisibleSelected = visibleDocs.length > 0 && visibleDocs.every(f => selectedIds.has(f.transaction_id));

    return (
        <div className="glass-panel" style={{ padding: '1.5rem', marginTop: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                    <FileText size={20} /> Filing History
                </h3>

                <div className="toggle-group">
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setFilter(cat.id)}
                            className={`toggle-btn ${filter === cat.id ? 'active' : ''}`}
                            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Filing Search */}
            <div className="input-group" style={{ marginBottom: '1.5rem' }}>
                <div style={{ position: 'absolute', left: '1rem', color: 'var(--secondary-color)' }}>
                    <Filter size={18} />
                </div>
                <input
                    type="text"
                    className="input-field"
                    placeholder="Search filing history..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: '3rem' }}
                />
            </div>

            {/* Bulk Actions Bar */}
            {filings.length > 0 && (
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    marginBottom: '1.5rem', padding: '0.75rem 1rem',
                    background: 'rgba(255,255,255,0.03)', borderRadius: '0.75rem',
                    border: '1px solid var(--glass-border)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <input
                            type="checkbox"
                            className="custom-checkbox"
                            checked={isAllVisibleSelected}
                            onChange={toggleSelectAll}
                        />
                        <span style={{ fontSize: '0.9rem', color: 'var(--secondary-color)' }}>
                            Select All ({visibleDocs.length} visible)
                        </span>
                    </div>
                    {selectedIds.size > 0 && (
                        <button
                            onClick={handleBulkDownload}
                            className="btn btn-primary"
                            disabled={downloading}
                            style={{ padding: '0.4rem 1rem', fontSize: '0.9rem' }}
                        >
                            {downloading ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                            {downloading ? 'Zipping...' : `Download ${selectedIds.size} Files`}
                        </button>
                    )}
                </div>
            )}

            {loading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                    <Loader2 className="animate-spin" style={{ margin: '0 auto 1rem' }} />
                    Loading {loadingCount > 0 ? `${loadingCount} ` : ''}documents...
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem', maxHeight: '600px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                    {filteredFilings.length === 0 ? (
                        <p style={{ textAlign: 'center', color: 'var(--secondary-color)' }}>No filings found.</p>
                    ) : (
                        filteredFilings.map((filing, i) => {
                            const info = formatFiling(filing);
                            const hasDoc = !!filing.links?.document_metadata;
                            const isSelected = selectedIds.has(filing.transaction_id);

                            return (
                                <div key={i} className="filing-item" style={{
                                    display: 'flex', alignItems: 'flex-start', gap: '1rem',
                                    padding: '1.25rem',
                                    background: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'rgba(30, 41, 59, 0.4)',
                                    borderRadius: '0.75rem',
                                    border: isSelected ? '1px solid var(--primary-color)' : '1px solid var(--glass-border)',
                                    transition: 'all 0.2s',
                                    opacity: hasDoc ? 1 : 0.7
                                }}>
                                    {hasDoc && (
                                        <div style={{ paddingTop: '0.25rem' }}>
                                            <input
                                                type="checkbox"
                                                className="custom-checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelection(filing.transaction_id)}
                                            />
                                        </div>
                                    )}

                                    {/* Date Column */}
                                    <div className="filing-date-col" style={{ minWidth: '100px', paddingTop: '0.25rem' }}>
                                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-color)' }}>
                                            {filing.date}
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--secondary-color)', marginTop: '0.25rem' }}>
                                            {filing.category?.replace(/-/g, ' ')}
                                        </div>
                                    </div>

                                    {/* Description Column */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                                            <span style={{ fontWeight: 600, fontSize: '1.1rem', color: 'white', wordBreak: 'break-word', lineHeight: '1.4' }}>{info.title}</span>
                                            {info.tags.map((tag, t) => (
                                                <span key={t} className="badge badge-neutral" style={{ fontSize: '0.75rem', padding: '0.1rem 0.5rem', whiteSpace: 'nowrap' }}>
                                                    {tag.label}
                                                </span>
                                            ))}
                                        </div>
                                        {info.subtitle && (
                                            <div style={{ fontSize: '0.9rem', color: 'var(--secondary-color)', marginBottom: '0.25rem' }}>
                                                {info.subtitle}
                                            </div>
                                        )}

                                    </div>

                                    {/* Action Column */}
                                    <div className="filing-action-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                                        {hasDoc ? (
                                            <>
                                                <button
                                                    onClick={() => handleDownload(filing.links.document_metadata, `${filing.date}_${filing.category}.pdf`)}
                                                    className="btn"
                                                    style={{
                                                        background: 'rgba(59, 130, 246, 0.1)',
                                                        color: '#60a5fa',
                                                        padding: '0.5rem 1rem',
                                                        border: '1px solid rgba(59, 130, 246, 0.2)'
                                                    }}
                                                >
                                                    <Download size={16} /> View PDF
                                                </button>
                                                {filing.pages && (
                                                    <span style={{ fontSize: '0.8rem', color: 'var(--secondary-color)' }}>
                                                        {filing.pages} pages
                                                    </span>
                                                )}
                                            </>
                                        ) : (
                                            <span style={{ color: 'var(--secondary-color)', fontSize: '0.8rem', fontStyle: 'italic' }}>
                                                No document
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};

export default FilingHistory;
