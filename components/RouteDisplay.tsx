import React, { useState, useRef } from 'react';
import { Stop, GeolocationPosition, DeliveryStatus } from '../types';
import { MapIcon, CameraIcon, CheckCircleIcon, XCircleIcon, ClockIcon, DownloadIcon, ListIcon, MapViewIcon } from './Icons';
import MapComponent from './MapComponent';

interface RouteDisplayProps {
  route: Stop[];
  userLocation: GeolocationPosition | null;
  onStopUpdate: (index: number, updatedStop: Stop) => void;
  onExport: () => void;
}

const statusConfig = {
    'Pendente': {
        icon: ClockIcon,
        color: 'text-yellow-400',
        bg: 'bg-yellow-900/50',
        border: 'border-yellow-600',
        button: 'bg-yellow-500 hover:bg-yellow-600',
    },
    'Entregue': {
        icon: CheckCircleIcon,
        color: 'text-green-400',
        bg: 'bg-green-900/50',
        border: 'border-green-600',
        button: 'bg-green-500 hover:bg-green-600',
    },
    'Falha na Entrega': {
        icon: XCircleIcon,
        color: 'text-red-400',
        bg: 'bg-red-900/50',
        border: 'border-red-600',
        button: 'bg-red-500 hover:bg-red-600',
    }
};

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

const StopItem: React.FC<{ stop: Stop; index: number; onUpdate: (updatedStop: Stop) => void; }> = ({ stop, index, onUpdate }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [notes, setNotes] = useState(stop.notes || '');
    const [photos, setPhotos] = useState<string[]>(stop.photos || []);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleStatusChange = (newStatus: DeliveryStatus) => {
        onUpdate({ ...stop, status: newStatus, notes, photos });
        if (newStatus !== 'Pendente') {
            setIsExpanded(false);
        }
    };

    const handleSave = () => {
        onUpdate({ ...stop, notes, photos });
        setIsExpanded(false);
    };

    const handlePhotoCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            try {
                const base64Photo = await fileToBase64(event.target.files[0]);
                setPhotos(prevPhotos => [...prevPhotos, base64Photo]);
            } catch (error) {
                console.error("Error converting file to base64", error);
                alert("Não foi possível carregar a foto.");
            }
        }
    };
    
    const removePhoto = (photoIndex: number) => {
        setPhotos(prevPhotos => prevPhotos.filter((_, i) => i !== photoIndex));
    };

    const StatusIcon = statusConfig[stop.status].icon;

    return (
        <li className="ml-6">
            <span className={`absolute flex items-center justify-center w-6 h-6 rounded-full -left-3 ring-8 ring-gray-800 text-white font-bold ${statusConfig[stop.status].button}`}>
                {index + 1}
            </span>
            <div className={`p-3 rounded-lg border ${statusConfig[stop.status].bg} ${statusConfig[stop.status].border}`}>
                <div className="flex justify-between items-center cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
                    <h3 className={`flex items-center text-lg font-semibold ${statusConfig[stop.status].color}`}>
                        <StatusIcon className="w-5 h-5 mr-3" />
                        {stop.address}
                    </h3>
                    <svg className={`w-6 h-6 text-gray-400 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>

                {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-gray-700 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-2">Atualizar Status:</label>
                            <div className="flex space-x-2">
                                {(['Entregue', 'Falha na Entrega', 'Pendente'] as DeliveryStatus[]).map(status => (
                                    <button key={status} onClick={() => handleStatusChange(status)} className={`px-3 py-1 text-sm font-semibold rounded-md text-white ${statusConfig[status].button}`}>
                                        {status}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label htmlFor={`notes-${index}`} className="block text-sm font-medium text-gray-300 mb-2">Notas:</label>
                            <textarea
                                id={`notes-${index}`}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                rows={3}
                                className="w-full bg-gray-900 border border-gray-600 rounded-md p-2 text-gray-200 focus:ring-cyan-500 focus:border-cyan-500"
                                placeholder="Adicione detalhes sobre a entrega..."
                            />
                        </div>

                        <div>
                             <label className="block text-sm font-medium text-gray-300 mb-2">Fotos:</label>
                             <div className="grid grid-cols-3 gap-2 mb-2">
                                {photos.map((photo, pIndex) => (
                                    <div key={pIndex} className="relative">
                                        <img src={photo} alt={`Evidência ${pIndex+1}`} className="rounded-md object-cover h-24 w-full" />
                                        <button onClick={() => removePhoto(pIndex)} className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-0.5">
                                            <XCircleIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                             </div>
                             <input type="file" accept="image/*" capture="environment" ref={fileInputRef} onChange={handlePhotoCapture} className="hidden" />
                             <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center justify-center px-4 py-2 border border-dashed border-gray-600 rounded-md text-sm font-medium text-gray-300 hover:border-cyan-500 hover:text-cyan-400">
                                 <CameraIcon className="w-5 h-5 mr-2" />
                                 Adicionar Foto
                             </button>
                        </div>
                        
                        <div className="flex justify-end">
                            <button onClick={handleSave} className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-md shadow-lg">
                                Salvar Alterações
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </li>
    );
};


const RouteDisplay: React.FC<RouteDisplayProps> = ({ route, userLocation, onStopUpdate, onExport }) => {
  const [view, setView] = useState<'list' | 'map'>('list');

  const isRouteComplete = route.every(stop => stop.status !== 'Pendente');

  return (
    <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700 mt-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-semibold flex items-center text-cyan-300">
          <MapIcon className="w-6 h-6 mr-3" />
          Sua Rota Otimizada
        </h2>
        <div className="flex items-center space-x-2">
            <button
                onClick={() => setView('list')}
                className={`p-2 rounded-md transition-colors ${view === 'list' ? 'bg-cyan-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                aria-label="Ver lista"
                title="Ver lista"
            >
                <ListIcon className="w-5 h-5" />
            </button>
            <button
                onClick={() => setView('map')}
                className={`p-2 rounded-md transition-colors ${view === 'map' ? 'bg-cyan-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                aria-label="Ver mapa"
                title="Ver mapa"
            >
                <MapViewIcon className="w-5 h-5" />
            </button>
        </div>
      </div>
     
      {view === 'list' ? (
        <>
            <div className="my-4">
                <button
                onClick={onExport}
                disabled={!isRouteComplete}
                className="flex items-center justify-center w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-transform transform hover:scale-105"
                title={isRouteComplete ? "Baixar relatório da rota" : "Finalize todas as entregas para exportar"}
                >
                Exportar Rota Atualizada
                <DownloadIcon className="w-5 h-5 ml-3" />
                </button>
            </div>
            <ol className="relative border-l border-gray-600 space-y-4 ml-2">
                {route.map((stop, index) => (
                <StopItem 
                    key={index} 
                    stop={stop} 
                    index={index} 
                    onUpdate={(updatedStop) => onStopUpdate(index, updatedStop)} 
                />
                ))}
            </ol>
        </>
      ) : (
        <MapComponent route={route} userLocation={userLocation} />
      )}
    </div>
  );
};

export default RouteDisplay;