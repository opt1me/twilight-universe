import React from 'react';
import { Building2, AlertTriangle, CheckCircle, Clock, ExternalLink } from 'lucide-react';

const CompanyCard = ({ company, onClick }) => {
    // Handle different field names between Search API and Profile API
    const name = company.company_name || company.title;
    const number = company.company_number;
    const status = company.company_status;
    const creationDate = company.date_of_creation;

    // Search API returns address_snippet, Profile API returns registered_office_address object
    const address = company.address_snippet ||
        (company.registered_office_address ?
            (company.registered_office_address.locality || company.registered_office_address.address_line_1)
            : 'Address not available');

    const getStatusColor = (status) => {
        if (!status) return 'badge-neutral';
        if (status === 'active') return 'badge-success';
        if (status.includes('liquidation') || status.includes('dissolved') || status.includes('closed')) return 'badge-danger';
        return 'badge-warning';
    };

    const getStatusIcon = (status) => {
        if (!status) return <Clock size={14} />;
        if (status === 'active') return <CheckCircle size={14} />;
        if (status.includes('liquidation') || status.includes('dissolved')) return <AlertTriangle size={14} />;
        return <Clock size={14} />;
    };

    return (
        <div
            className="glass-panel animate-fade-in"
            style={{ padding: '1.5rem', cursor: 'pointer', transition: 'transform 0.2s', display: 'flex', flexDirection: 'column' }}
            onClick={() => onClick(company)}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flex: 1 }}>
                    <div style={{
                        width: '48px', height: '48px',
                        borderRadius: '12px',
                        background: 'rgba(59, 130, 246, 0.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#3b82f6',
                        flexShrink: 0
                    }}>
                        <Building2 size={24} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem', wordBreak: 'break-word', lineHeight: '1.4' }} title={name}>
                            {name}
                        </h3>
                        <p style={{ color: 'var(--secondary-color)', fontSize: '0.9rem', margin: 0 }}>#{number}</p>
                    </div>
                </div>
                {status && (
                    <span className={`badge ${getStatusColor(status)}`} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap', marginLeft: '0.5rem' }}>
                        {getStatusIcon(status)}
                        {status}
                    </span>
                )}
                <a
                    href={`https://find-and-update.company-information.service.gov.uk/company/${number}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        padding: '0.4rem', borderRadius: '8px',
                        background: 'rgba(255,255,255,0.05)', color: 'var(--secondary-color)',
                        transition: 'all 0.2s', display: 'flex'
                    }}
                    title="View on Companies House"
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)'; e.currentTarget.style.color = '#fff'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'var(--secondary-color)'; }}
                >
                    <ExternalLink size={16} />
                </a>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.9rem', marginTop: 'auto' }}>
                <div>
                    <p style={{ color: 'var(--secondary-color)', marginBottom: '0.25rem' }}>Incorporated</p>
                    <p style={{ margin: 0 }}>{creationDate || 'N/A'}</p>
                </div>
                <div>
                    <p style={{ color: 'var(--secondary-color)', marginBottom: '0.25rem' }}>Address</p>
                    <p style={{ margin: 0, wordBreak: 'break-word', lineHeight: '1.4' }}>
                        {address}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default CompanyCard;
