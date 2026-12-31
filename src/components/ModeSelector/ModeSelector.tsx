import { Fragment } from 'react';
import { JobMode } from '../../types';
import { t } from '../../locales/i18n';
import './mode-selector.styles.css';

const MODES: JobMode[] = ['video', 'audio', 'transcription', 'complex'];

interface ModeSelectorProps {
	mode: JobMode;
	setMode: (mode: JobMode) => void;
}

export const ModeSelector = ({ mode, setMode }: ModeSelectorProps) => (
	<div className='segmented-control'>
		{MODES.map((value) => (
			<Fragment key={value}>
				<input
					type='radio'
					name='mode'
					value={value}
					id={`mode-${value}`}
					checked={mode === value}
					onChange={() => setMode(value)}
				/>
				<label htmlFor={`mode-${value}`}>{t(`app.modes.${value}`)}</label>
			</Fragment>
		))}
	</div>
);
