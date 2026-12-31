import { useRef, useState, ChangeEvent, DragEvent } from 'react';
import { JobMode } from '../../types';
import { t } from '../../locales/i18n';
import './upload-zone.styles.css';

const INPUT_TYPES: Record<JobMode, 'video' | 'audio'> = {
	video: 'video',
	audio: 'video',
	complex: 'video',
	transcription: 'audio',
};

interface UploadZoneProps {
	onFilesSelected: (files: File[]) => void;
	mode: JobMode;
}

export const UploadZone = ({ onFilesSelected, mode }: UploadZoneProps) => {
	const [isDragOver, setIsDragOver] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		setIsDragOver(true);
	};

	const handleDragLeave = () => {
		setIsDragOver(false);
	};

	const handleDrop = (e: DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		setIsDragOver(false);
		if (e.dataTransfer.files) {
			handleFiles(e.dataTransfer.files);
		}
	};

	const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
		if (e.target.files) {
			handleFiles(e.target.files);
		}
		e.target.value = ''; // Reset input
	};

	const handleFiles = (fileList: FileList) => {
		const files = Array.from(fileList);
		const isValid = (file: File) => file.type.startsWith(`${INPUT_TYPES[mode]}/`);
		const validFiles = files.filter(isValid);
		const skippedNames = files.filter((file) => !isValid(file)).map((file) => file.name);

		if (skippedNames.length > 0) {
			const alertText = t('app.upload.alert_text', {
				mode: t(mode === 'video' ? 'app.modes.video_full' : `app.modes.${mode}`),
				expected: t(`app.modes.expected_${INPUT_TYPES[mode]}`),
			});
			alert(`${alertText}\n\n${t('app.upload.alert_skipped')}\n${skippedNames.join('\n')}`);
		}

		if (validFiles.length > 0) onFilesSelected(validFiles);
	};

	return (
		<div
			id='dropZone'
			className={isDragOver ? 'dragover' : ''}
			onClick={() => fileInputRef.current?.click()}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
		>
			<p>{t('app.upload.drop_hint')}</p>
			<input
				type='file'
				ref={fileInputRef}
				onChange={handleFileInputChange}
				multiple
				accept='video/*,audio/*'
				style={{ display: 'none' }}
			/>
		</div>
	);
};
