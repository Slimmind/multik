import { useEffect, useMemo, useState } from 'react';
import Header from './components/header';
import Sidebar from './components/Sidebar';
import ModeSelector from './components/ModeSelector';
import UploadZone from './components/UploadZone';
import { EncodingToggle } from './components/EncodingToggle/EncodingToggle';
import JobList from './components/JobList';
import Footer from './components/footer';
import { JobActionsProvider } from './context/JobActionsContext';
import useSocket from './hooks/useSocket';
import useUploadQueue from './hooks/useUploadQueue';
import { useTheme } from './hooks/useTheme';
import { useJobs } from './hooks/useJobs';
import { useJobActions } from './hooks/useJobActions';
import { useEncodingMode } from './hooks/useEncodingMode';
import { useNotifications } from './hooks/useNotifications';
import { STORAGE_KEYS } from './constants/storage';
import { getClientId } from './utils/id';
import { JobMode } from './types';

const getSavedMode = () => (sessionStorage.getItem(STORAGE_KEYS.MODE) as JobMode | null) ?? 'video';

export default function App() {
	const [clientId] = useState(getClientId);
	const [mode, setMode] = useState(getSavedMode);
	const { isDarkTheme, toggleTheme } = useTheme();
	const { isRPi, encodingMode, setEncodingMode } = useEncodingMode();
	const { requestPermission } = useNotifications();
	const { jobs, addJobs, updateJob, updateUploadingJob, removeJob, moveToTop, syncJobs } = useJobs();
	const { enqueueUploads, cancelUpload } = useUploadQueue(clientId, updateJob, updateUploadingJob);
	useSocket(clientId, { syncJobs, updateJob, moveToTop });

	const { handleFilesSelected, onCancel, onDelete, onRetry, onCorrect } = useJobActions({
		jobs,
		addJobs,
		updateJob,
		removeJob,
		enqueueUploads,
		cancelUpload,
	});

	const jobActions = useMemo(
		() => ({ onCancel, onDelete, onRetry, onCorrect }),
		[onCancel, onDelete, onRetry, onCorrect],
	);

	useEffect(() => {
		sessionStorage.setItem(STORAGE_KEYS.MODE, mode);
	}, [mode]);

	useEffect(() => {
		requestPermission();
	}, [requestPermission]);

	return (
		<JobActionsProvider value={jobActions}>
			<Header isDarkTheme={isDarkTheme} toggleTheme={toggleTheme} />

			<div className='app-wrapper'>
				<Sidebar>
					<ModeSelector mode={mode} setMode={setMode} />
				</Sidebar>

				<div className='content'>
					<UploadZone
						onFilesSelected={(files) => handleFilesSelected(files, mode, encodingMode)}
						mode={mode}
					/>

					{mode === 'video' && isRPi && (
						<EncodingToggle
							encodingMode={encodingMode}
							setEncodingMode={setEncodingMode}
							disabled={jobs.some((job) => job.status !== 'completed' && job.status !== 'error')}
						/>
					)}

					<JobList jobs={jobs} mode={mode} />
				</div>
			</div>

			<Footer />
		</JobActionsProvider>
	);
}
