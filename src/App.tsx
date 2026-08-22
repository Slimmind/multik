import React, { useState } from 'react';
import Header from './components/header';
import useSocket from './hooks/useSocket';
import useUploadQueue from './hooks/useUploadQueue';
import useInit from './hooks/useInit';
import { JobMode } from './types';
import ModeSelector from './components/ModeSelector';
import UploadZone from './components/UploadZone';
import { EncodingToggle } from './components/EncodingToggle/EncodingToggle';
import JobList from './components/JobList';
import { useJobs } from './hooks/useJobs';
import { useJobActions } from './hooks/useJobActions';
import { useEncodingMode } from './hooks/useEncodingMode';
import { Footer } from './components/footer/Footer';
import { useNotifications } from './hooks/useNotifications';
import Sidebar from './components/Sidebar';
import { JobActionsProvider } from './context/JobActionsContext';

export default function App() {
	const [mode, setMode] = useState<JobMode>('video');
	const { requestPermission } = useNotifications();

	React.useEffect(() => {
		requestPermission();
	}, [requestPermission]);

	const { clientId, isDarkTheme, toggleTheme, isRPi, systemInfoLoaded } = useInit();
	const { encodingMode, setEncodingMode } = useEncodingMode(isRPi, systemInfoLoaded);
	const { jobs, setJobs, updateJob, moveToTop } = useJobs(clientId);
	const { addToQueue, cancelUpload, retryUpload } = useUploadQueue(clientId, updateJob);
	useSocket(clientId, updateJob, moveToTop);

	// -- Actions --
	const {
		handleFilesSelected,
		handleCancel,
		handleDelete,
		handleRetry,
		handleTranscribe,
		handleCorrect,
	} = useJobActions({
		jobs,
		setJobs,
		updateJob,
		clientId,
		cancelUpload,
		retryUpload,
		setMode,
	});

	return (
		<JobActionsProvider value={{
			onCancel: handleCancel,
			onDelete: handleDelete,
			onRetry: handleRetry,
			onTranscribe: handleTranscribe,
			onCorrect: handleCorrect,
		}}>
			<Header isDarkTheme={isDarkTheme} toggleTheme={toggleTheme} />

			<div className='app-wrapper'>
				<Sidebar>
					<ModeSelector mode={mode} setMode={setMode} />
				</Sidebar>

				<div className='content'>
					<UploadZone
						onFilesSelected={(files) =>
							handleFilesSelected(files, mode, encodingMode, addToQueue)
						}
						mode={mode}
					/>

					{mode === 'video' && isRPi && (
						<EncodingToggle
							encodingMode={encodingMode}
							setEncodingMode={setEncodingMode}
							disabled={jobs.some(
								(job) => job.status !== 'completed' && job.status !== 'error',
							)}
						/>
					)}

					<JobList jobs={jobs} mode={mode} />
				</div>
			</div>

			<Footer />
		</JobActionsProvider>
	);
}
