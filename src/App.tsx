import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Stop, GeolocationPosition } from './types';
import { parseExcelFile } from './utils/fileReader';
import { getOptimizedRoute } from './services/routeService';
import FileUpload from './components/FileUpload';
import RouteDisplay from './components/RouteDisplay';
import ProgressBar from './components/ProgressBar';
import { MapPinIcon, AlertTriangleIcon, UploadCloudIcon, RouteIcon } from './components/Icons';

// This script relies on the xlsx library being loaded from a CDN in index.html
declare var XLSX: any;

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [userLocation, setUserLocation] = useState<GeolocationPosition | null>(null);
  const [optimizedRoute, setOptimizedRoute] = useState<Stop[]>([]);
  const [loadingState, setLoadingState] = useState({ isLoading: true, message: 'Obtendo sua localização...', progress: null as number | null });
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  
  // Use a ref for file to avoid re-running the effect on file change
  const fileRef = useRef<File | null>(null);
  fileRef.current = file;

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocalização não é suportada por este navegador.');
      setLoadingState({ isLoading: false, message: '', progress: null });
      return;
    }

    if (window.isSecureContext === false) {
      setError('A geolocalização requer uma conexão segura (HTTPS).');
       setLoadingState({ isLoading: false, message: '', progress: null });
      return;
    }

    const handleLocationSuccess = (position: GeolocationPosition) => {
      setUserLocation(position);
      // Only stop loading if we aren't generating a route
      if (!fileRef.current) {
         setError(null);
         setLoadingState({ isLoading: false, message: '', progress: null });
      }
    };
    
    const handleLocationError = (err: GeolocationPositionError) => {
        let errorMessage;
        switch (err.code) {
            case err.PERMISSION_DENIED:
                errorMessage = 'Permissão de localização negada. Por favor, habilite o acesso à localização nas configurações do seu navegador para usar o aplicativo.';
                break;
            case err.POSITION_UNAVAILABLE:
                errorMessage = 'Informação de localização indisponível no momento. Verifique se o GPS está ativado ou tente novamente.';
                break;
            case err.TIMEOUT:
                errorMessage = 'A solicitação de localização expirou. Por favor, verifique sua conexão e tente novamente.';
                break;
            default:
                errorMessage = `Ocorreu um erro desconhecido ao obter sua localização (Código: ${err.code}).`;
                break;
        }
        setError(errorMessage);
        setLoadingState({ isLoading: false, message: '', progress: null });
    };

    const options = {
      enableHighAccuracy: true,
      timeout: 20000, // Increased timeout to 20 seconds
      maximumAge: 0 
    };

    watchId.current = navigator.geolocation.watchPosition(
      handleLocationSuccess,
      handleLocationError,
      options
    );
    
    return () => {
        if(watchId.current !== null) {
            navigator.geolocation.clearWatch(watchId.current);
        }
    }
  }, []); // Empty dependency array ensures this runs only once on mount

  const handleFileSelect = (selectedFile: File | null) => {
    setFile(selectedFile);
    setOptimizedRoute([]);
    setError(null);
  };

  const generateRoute = useCallback(async () => {
    if (!file || !userLocation) {
      setError('Por favor, carregue um arquivo e permita o acesso à localização para continuar.');
      return;
    }

    setLoadingState({ isLoading: true, message: 'Iniciando...', progress: 0 });
    setError(null);
    setOptimizedRoute([]);

    try {
      setLoadingState({ isLoading: true, message: 'Lendo o arquivo Excel...', progress: 10 });
      const addresses = await parseExcelFile(file);
      if (addresses.length === 0) {
        throw new Error('Nenhum endereço encontrado na coluna "Endereço Completo" da sua planilha.');
      }
      
      setLoadingState({ isLoading: true, message: 'Geocodificando endereços e otimizando a rota...', progress: 40 });
      const route = await getOptimizedRoute(addresses, {
        lat: userLocation.coords.latitude,
        lng: userLocation.coords.longitude,
      });

      setLoadingState({ isLoading: true, message: 'Rota otimizada! Preparando mapa...', progress: 100 });
      setOptimizedRoute(route);
    } catch (err) {
      const errorMessage = (err instanceof Error) ? err.message : 'Ocorreu um erro desconhecido.';
      console.error(err);
      setError(`Falha ao gerar a rota: ${errorMessage}`);
    } finally {
      setTimeout(() => {
        setLoadingState({ isLoading: false, message: '', progress: null });
      }, 500);
    }
  }, [file, userLocation]);

  const handleStopUpdate = (index: number, updatedStop: Stop) => {
    setOptimizedRoute(currentRoute => 
      currentRoute.map((stop, i) => (i === index ? updatedStop : stop))
    );
  };

  const handleExport = () => {
    const dataToExport = optimizedRoute.map(stop => ({
        'Endereço': stop.address,
        'Status': stop.status,
        'Notas': stop.notes || '',
        'Fotos': stop.photos?.length || 0,
        'Latitude': stop.lat,
        'Longitude': stop.lng,
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Status da Rota");
    XLSX.writeFile(workbook, `rota_atualizada_${new Date().toISOString().split('T')[0]}.xlsx`);
  };
  
  const isGeneratingRoute = loadingState.isLoading && loadingState.progress !== null;
  const isFetchingLocation = loadingState.isLoading && loadingState.progress === null;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans p-4 flex flex-col items-center">
      <div className="w-full max-w-2xl mx-auto">
        <header className="text-center my-6">
          <h1 className="text-4xl font-bold text-cyan-400 tracking-tight">Otimizador de Rotas de Entrega</h1>
          <p className="text-gray-400 mt-2">Carregue sua planilha, e nós criaremos a rota mais eficiente para você.</p>
        </header>

        <main className="space-y-6">
          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 flex items-center text-cyan-300">
              <UploadCloudIcon className="w-6 h-6 mr-3" />
              Passo 1: Carregar Planilha
            </h2>
            <FileUpload onFileSelect={handleFileSelect} />
          </div>

          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 flex items-center text-cyan-300">
              <MapPinIcon className="w-6 h-6 mr-3" />
              Passo 2: Ponto de Partida
            </h2>
            {userLocation ? (
              <p className="text-green-400">
                Localização em tempo real ativa! A rota começará na sua posição atual.
              </p>
            ) : isFetchingLocation ? (
              <div className="flex items-center text-yellow-400">
                <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                <span>{loadingState.message}</span>
              </div>
            ) : (
                <p className="text-red-400">{error || 'Aguardando permissão de localização...'}</p>
            )}
          </div>
          
          <div className="flex justify-center mt-6">
            <button
              onClick={generateRoute}
              disabled={!file || !userLocation || loadingState.isLoading}
              className="flex items-center justify-center w-full max-w-sm bg-cyan-500 hover:bg-cyan-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-transform transform hover:scale-105"
            >
              <RouteIcon className="w-6 h-6 mr-3" />
              {isGeneratingRoute ? 'Gerando Rota...' : 'Gerar Rota Otimizada'}
            </button>
          </div>
          
          {isGeneratingRoute && <ProgressBar progress={loadingState.progress ?? 0} message={loadingState.message} />}

          {error && !loadingState.isLoading && (
             <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-3 rounded-lg relative mt-6" role="alert">
                <strong className="font-bold flex items-center">
                    <AlertTriangleIcon className="w-5 h-5 mr-2" />
                    Erro:
                </strong>
                <span className="block sm:inline ml-1">{error}</span>
            </div>
          )}
          
          {optimizedRoute.length > 0 && !isGeneratingRoute &&
            <RouteDisplay 
              route={optimizedRoute} 
              userLocation={userLocation}
              onStopUpdate={handleStopUpdate}
              onExport={handleExport}
            />
          }
        </main>
      </div>
    </div>
  );
};

export default App;