import React from 'react';
import { User, Calendar, MapPin, ChevronRight } from 'lucide-react';

const DirectorCard = ({ officer, onClick }) => {
  const { title, date_of_birth, address_snippet } = officer;

  // Extract ID from links if available to ensure we can fetch profile
  // links: { self: "/officers/{id}/appointments" }
  const id = officer.links?.self?.split('/')[2];

  return (
    <div
      className="glass-panel animate-fade-in"
      style={{
        padding: '1.5rem',
        cursor: 'pointer',
        transition: 'transform 0.2s',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
      onClick={() => onClick({ ...officer, id })}
      onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.02)')}
      onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(139, 92, 246, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#8b5cf6',
            }}
          >
            <User size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>{title}</h3>
            {date_of_birth && (
              <p
                style={{
                  color: 'var(--secondary-color)',
                  fontSize: '0.9rem',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <Calendar size={14} /> Born: {date_of_birth.year}-{date_of_birth.month}
              </p>
            )}
          </div>
        </div>
        <ChevronRight size={20} color="var(--secondary-color)" />
      </div>

      <div style={{ marginTop: 'auto', fontSize: '0.9rem', color: 'var(--secondary-color)' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <MapPin size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
          <span>{address_snippet}</span>
        </div>
      </div>
    </div>
  );
};

export default DirectorCard;
