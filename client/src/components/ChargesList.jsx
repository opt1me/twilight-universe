import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { saveAs } from 'file-saver';
import { FileText, Download, Filter, Loader2, Gavel, Check, AlertCircle } from 'lucide-react';

const ChargesList = ({ charges, cachedFilings, companyNumber, onFilingsFetched }) => {
  const [downloading, setDownloading] = useState(false);
  const [filings, setFilings] = useState(cachedFilings || []);
  const [filter, setFilter] = useState('all');
  const [loadingFilings, setLoadingFilings] = useState(false);

  useEffect(() => {
    if (cachedFilings) {
      setFilings(cachedFilings);
      setLoadingFilings(false);
    } else if (companyNumber && !loadingFilings && filings.length === 0) {
      fetchFilings();
    }
    // `loadingFilings` and `filings.length` are re-entrancy guards, and
    // `fetchFilings` is redeclared every render. Adding any of them re-runs this
    // effect on each fetch state change, which loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cachedFilings, companyNumber]);

  const fetchFilings = async () => {
    setLoadingFilings(true);
    try {
      let allItems = [];
      let startIndex = 0;
      const itemsPerPage = 100;
      let hasMore = true;

      while (hasMore) {
        const response = await axios.get(`/api/company/${companyNumber}/filing-history`, {
          params: { start_index: startIndex, items_per_page: itemsPerPage },
        });
        const items = response.data.items || [];
        if (items.length === 0) hasMore = false;
        else {
          allItems = [...allItems, ...items];
          if (items.length < itemsPerPage) hasMore = false;
          else {
            startIndex += itemsPerPage;
            await new Promise((r) => setTimeout(r, 100));
          }
        }
      }

      setFilings(allItems);
      if (onFilingsFetched) onFilingsFetched(allItems);
    } catch (err) {
      console.error('Error loading filings for charges:', err);
    } finally {
      setLoadingFilings(false);
    }
  };

  const findChargeDocument = (charge) => {
    if (!filings || filings.length === 0) return null;
    const createdDate = charge.created_on;
    const deliveredDate = charge.delivered_on;

    const candidates = filings.filter((f) => {
      const isChargeDoc =
        f.category === 'mortgage' ||
        f.description?.toLowerCase().includes('charge') ||
        f.description?.toLowerCase().includes('mortgage');
      if (!isChargeDoc) return false;
      if (f.date === createdDate || f.date === deliveredDate) return true;
      return false;
    });

    return candidates.length > 0 ? candidates[0] : null;
  };

  const handleDownload = async (docUrl, fileName) => {
    if (!docUrl) return;
    setDownloading(true);
    try {
      const parts = docUrl.split('/');
      const docId = parts[parts.length - 1];
      const proxyUrl = `/api/document/${docId}/content`;
      const response = await axios.get(proxyUrl, { responseType: 'blob' });
      saveAs(response.data, `${fileName}.pdf`);
    } catch (error) {
      console.error('Download failed', error);
      alert('Failed to download document.');
    } finally {
      setDownloading(false);
    }
  };

  const filteredCharges = charges.filter((c) => {
    if (filter === 'all') return true;
    if (filter === 'satisfied') return c.status?.includes('satisfied');
    return c.status === filter;
  });

  return (
    <div style={{ display: 'grid', gap: '1.5rem', animation: 'fadeIn 0.5s ease-out' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <h2
          style={{
            fontSize: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            margin: 0,
          }}
        >
          <Gavel className="text-primary" />
          Charges
          <span style={{ fontSize: '1rem', opacity: 0.7, fontWeight: 'normal' }}>
            ({filteredCharges.length})
          </span>
        </h2>

        <div className="toggle-group" style={{ flexWrap: 'wrap' }}>
          <button
            onClick={() => setFilter('all')}
            className={`toggle-btn ${filter === 'all' ? 'active' : ''}`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('outstanding')}
            className={`toggle-btn ${filter === 'outstanding' ? 'active' : ''}`}
          >
            Outstanding
          </button>
          <button
            onClick={() => setFilter('satisfied')}
            className={`toggle-btn ${filter === 'satisfied' ? 'active' : ''}`}
          >
            Satisfied
          </button>
        </div>
      </div>

      {filteredCharges.length === 0 ? (
        <div
          style={{
            padding: '2rem',
            textAlign: 'center',
            color: 'var(--secondary-color)',
            background: 'rgba(30, 41, 59, 0.4)',
            borderRadius: '0.75rem',
          }}
        >
          <Check size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
          <p>No charges match the selected filter.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {filteredCharges.map((charge, i) => {
            const linkedDoc = findChargeDocument(charge);
            const title =
              charge.persons_entitled && charge.persons_entitled.length > 0
                ? charge.persons_entitled.map((p) => p.name).join(', ')
                : charge.classification?.description || 'Registered Charge';

            return (
              <div
                key={i}
                className="glass-panel responsive-flex"
                style={{
                  padding: '1.5rem',
                  display: 'flex',
                  gap: '1.5rem',
                  alignItems: 'flex-start',
                  background: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid var(--glass-border)',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      marginBottom: '0.5rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '600', margin: 0 }}>{title}</h3>
                    <span
                      className={`badge ${charge.status === 'outstanding' ? 'badge-warning' : 'badge-success'}`}
                    >
                      {charge.status}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1fr',
                      gap: '0.5rem 1rem',
                      fontSize: '0.9rem',
                      color: 'var(--secondary-color)',
                    }}
                  >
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

                  {charge.particulars && (
                    <div
                      style={{
                        marginTop: '1rem',
                        background: 'rgba(0,0,0,0.2)',
                        padding: '0.75rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.85rem',
                      }}
                    >
                      <div
                        style={{
                          color: 'var(--secondary-color)',
                          marginBottom: '0.25rem',
                          fontSize: '0.75rem',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                        }}
                      >
                        Particulars
                      </div>
                      <div style={{ lineHeight: '1.4' }}>
                        {typeof charge.particulars === 'string'
                          ? charge.particulars
                          : charge.particulars.description ||
                            Object.entries(charge.particulars).map(([k, v]) => (
                              <div key={k}>
                                {k.replace(/_/g, ' ')}: {String(v)}
                              </div>
                            ))}
                      </div>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: '0.5rem',
                    minWidth: '160px',
                  }}
                >
                  {linkedDoc && linkedDoc.links?.document_metadata ? (
                    <button
                      onClick={() =>
                        handleDownload(
                          linkedDoc.links.document_metadata,
                          `Charge_${charge.charge_code || 'Doc'}`
                        )
                      }
                      className="btn btn-primary"
                      disabled={downloading}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        justifyContent: 'center',
                      }}
                    >
                      {downloading ? (
                        <Loader2 className="animate-spin" size={16} />
                      ) : (
                        <Download size={16} />
                      )}
                      Download PDF
                    </button>
                  ) : loadingFilings ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.85rem',
                        color: 'var(--secondary-color)',
                      }}
                    >
                      <Loader2 className="animate-spin" size={14} /> checking docs...
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: '0.85rem',
                        color: 'var(--secondary-color)',
                        fontStyle: 'italic',
                      }}
                    >
                      Document not available
                    </div>
                  )}
                  {linkedDoc && (
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--success-color)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Check size={12} /> Found {linkedDoc.type} ({linkedDoc.date})
                    </div>
                  )}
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
