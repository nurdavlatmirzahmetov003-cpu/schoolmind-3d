import React from 'react';
import { Button, Icon } from '../components/UI.jsx';

export function GameMessage({ message, positive = false }) {
  return (
    <div className="arc-live" aria-live="polite">
      {message && <div className={'arc-message' + (positive ? ' is-good' : '')}>
        <Icon name={positive ? 'CircleCheck' : 'Lightbulb'} size={19} /><p>{message}</p>
      </div>}
    </div>
  );
}

export function GameHud({ label, value, max }) {
  return (
    <div className="arc-hud">
      <b>{label}</b><progress value={value} max={max} aria-label={label} /><strong>{value}/{max}</strong>
    </div>
  );
}

export function OptionButtons({ options, choose }) {
  return <div className="arc-options">{options.map(([id, label]) => (
    <Button type="button" variant="secondary" key={id} onClick={() => choose(id)}>{label}</Button>
  ))}</div>;
}
