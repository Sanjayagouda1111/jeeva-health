import React from 'react';
import styles from './LiveMap.module.css';

const LiveMap = ({ patientLocation, doctorLocation }) => {
  return (
    <div className={styles.mapPlaceholder}>
      <div className={styles.mockMap}>
        <div>🗺️ Live Tracking</div>
        {patientLocation && <div>📍 Patient: {patientLocation.lat.toFixed(4)}, {patientLocation.lng.toFixed(4)}</div>}
        {doctorLocation && <div>🚑 Doctor: {doctorLocation.lat.toFixed(4)}, {doctorLocation.lng.toFixed(4)}</div>}
      </div>
    </div>
  );
};
export default LiveMap;