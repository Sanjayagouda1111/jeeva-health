import React, { useState } from 'react';
import styles from './TimeSlotPicker.module.css';

const TimeSlotPicker = ({ bookedSlots = [], onSelect }) => {
  const slots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];
  const [selected, setSelected] = useState('');

  const handleSelect = (slot) => {
    if (bookedSlots.includes(slot)) return;
    setSelected(slot);
    onSelect(slot);
  };

  return (
    <div className={styles.picker}>
      <div className={styles.slots}>
        {slots.map(slot => (
          <button
            key={slot}
            onClick={() => handleSelect(slot)}
            disabled={bookedSlots.includes(slot)}
            className={`${styles.slot} ${selected === slot ? styles.active : ''}`}
          >
            {slot}
          </button>
        ))}
      </div>
    </div>
  );
};
export default TimeSlotPicker;