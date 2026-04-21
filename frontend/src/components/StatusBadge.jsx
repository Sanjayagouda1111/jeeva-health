import React from 'react';

const StatusBadge = ({ status, showLabel = true }) => {
  const getStatusConfig = (status) => {
    const configs = {
      pending_admin: {
        label: '⏳ Pending Admin',
        color: '#f59e0b',
        bgColor: '#fef3c7'
      },
      doctor_assigned: {
        label: '👨‍⚕️ Doctor Assigned',
        color: '#3b82f6',
        bgColor: '#dbeafe'
      },
      doctor_proposed_slot: {
        label: '📅 Slot Proposed',
        color: '#8b5cf6',
        bgColor: '#ede9fe'
      },
      confirmed_paid: {
        label: '✅ Confirmed & Paid',
        color: '#10b981',
        bgColor: '#d1fae5'
      },
      visited: {
        label: '🏥 Visit Completed',
        color: '#06b6d4',
        bgColor: '#cffafe'
      },
      completed: {
        label: '⭐ Feedback Given',
        color: '#059669',
        bgColor: '#d1fae5'
      },
      rejected: {
        label: '❌ Rejected',
        color: '#ef4444',
        bgColor: '#fee2e2'
      }
    };
    
    return configs[status] || {
      label: status,
      color: '#64748b',
      bgColor: '#f1f5f9'
    };
  };
  
  const config = getStatusConfig(status);
  
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '0.25rem 0.75rem',
        borderRadius: '2rem',
        fontSize: '0.75rem',
        fontWeight: '600',
        backgroundColor: config.bgColor,
        color: config.color
      }}
    >
      {showLabel ? config.label : ''}
    </span>
  );
};

export default StatusBadge;