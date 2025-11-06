import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Stop, GeolocationPosition } from './types';
import { parseExcelFile } from './utils/fileReader';
import { getOptimizedRoute } from './services/geminiService';
import FileUpload from './components/FileUpload';
import RouteDisplay from './components/RouteDisplay';
import Spinner from './components/Spinner';
import { MapPinIcon, AlertTriangleIcon, UploadCloudIcon, RouteIcon } from './components/Icons';

// This script relies on the xlsx library being loaded from a CDN in index.html
declare var XLSX: any;

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [userLocation, setUserLocation] = useState<GeolocationPosition | null>(null);
  const [optimizedRoute, setOptimizedRoute] = useState<Stop[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const fileRef = useRef<File | null>(null);
  fileRef.current = file;

  useEffect(() => {
    // Carregar rota salva do localStorage no carregamento inicial
    const savedRoute = localStorage.getItem('optimizedRoute');
    if (savedRoute) {
        try {
            const parsedRoute: Stop[] = JSON.parse(savedRoute);
            if (Array.isArray(parsedRoute)) {
                setOptimizedRoute(parsedRoute);
            }
        } catch (e) {
            console.error("Falha ao analisar a rota salva do localStorage", e);
            localStorage.removeItem('optimizedRoute');
        }
    }

    setLoadingMessage('Obtendo sua localização...');
    setIsLoading(true);

    const handleLocationError = (error: GeolocationPositionError) => {
        let errorMessage = 'Não foi possível obter a sua localização. Por favor, habilite os serviços de localização no seu navegador e atualize a página.';
        switch (error.code) {
            case error.PERMISSION_DENIED:
                errorMessage = 'Você negou o acesso à localização. Por favor, habilite-o nas configurações do seu navegador para continuar.';
                break;
            case error.POSITION_UNAVAILABLE:
                errorMessage = 'As informações de localização não estão disponíveis. Verifique o sinal do seu GPS ou a conexão de rede.';
                break;
            case error.TIMEOUT:
                errorMessage = 'A solicitação de localização demorou muito para responder. Verifique sua conexão e tente novamente.';
                break;
        }
        setError(errorMessage);
        setIsLoading(false);
    };

    if (navigator.geolocation) {
      watchId.current = navigator.geolocation.watchPosition(
        (position) => {
          setUserLocation(position);
          // Only stop the initial loading spinner if no file is uploaded yet.
          // This prevents a background location update from stopping the "Generating Route..." spinner.
          if (!fileRef.current) {
             setError(null);
             setIsLoading(false);
          }
        },
        handleLocationError,
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 } // Increased timeout for better reliability
      );
    } else {
      setError('Geolocalização não é suportada por este navegador.');
      setIsLoading(false);
    }
    
    return () => {
        if(watchId.current) {
            navigator.geolocation.clearWatch(watchId.current);
        }
    }
  }, []); // Empty dependency array ensures this runs only once on mount

  // Persistir o estado da rota no localStorage sempre que ele mudar
  useEffect(() => {
    if (optimizedRoute.length > 0) {
      localStorage.setItem('optimizedRoute', JSON.stringify(optimizedRoute));
    } else {
      // Se a rota for limpa (por exemplo, ao carregar um novo arquivo), remova-a do armazenamento.
      const savedRoute = localStorage.getItem('optimizedRoute');
      if (savedRoute) localStorage.removeItem('optimizedRoute');
    }
  }, [optimizedRoute]);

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

    setIsLoading(true);
    setError(null);
    setOptimizedRoute([]);

    try {
      setLoadingMessage('Lendo o arquivo Excel...');
      const addresses = await parseExcelFile(file);
      if (addresses.length === 0) {
        throw new Error('Nenhum endereço encontrado na coluna "Endereço Completo" da sua planilha.');
      }
      
      setLoadingMessage('Otimizando a rota com a IA...');
      const route = await getOptimizedRoute(addresses, {
        lat: userLocation.coords.latitude,
        lng: userLocation.coords.longitude,
      });
      setOptimizedRoute(route);
    } catch (err) {
      const errorMessage = (err instanceof Error) ? err.message : 'Ocorreu um erro desconhecido.';
      console.error(err);
      setError(`Falha ao gerar a rota: ${errorMessage}`);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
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

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans p-4 flex flex-col items-center">
      <div className="w-full max-w-7xl mx-auto">
        <header className="text-center my-6">
          <h1 className="text-4xl font-bold text-cyan-400 tracking-tight">Otimizador de Rotas de Entrega</h1>
          <p className="text-gray-400 mt-2">Carregue sua planilha, e nós criaremos a rota mais eficiente para você.</p>
        </header>

        <main className="lg:grid lg:grid-cols-2 lg:gap-8">
          <div className="space-y-6">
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
                ) : (
                <p className="text-yellow-400">
                    Aguardando permissão de localização...
                </p>
                )}
            </div>
            
            <div className="flex justify-center mt-6">
                <button
                onClick={generateRoute}
                disabled={!file || !userLocation || isLoading}
                className="flex items-center justify-center w-full max-w-sm bg-cyan-500 hover:bg-cyan-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg shadow-lg transition-transform transform hover:scale-105"
                >
                <RouteIcon className="w-6 h-6 mr-3" />
                {isLoading ? 'Gerando Rota...' : 'Gerar Rota Otimizada'}
                </button>
            </div>
          </div>

          <div className="mt-6 lg:mt-0">
            {isLoading && <Spinner message={loadingMessage} />}

            {error && (
                <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-3 rounded-lg relative" role="alert">
                    <strong className="font-bold flex items-center">
                        <AlertTriangleIcon className="w-5 h-5 mr-2" />
                        Erro:
                    </strong>
                    <span className="block sm:inline ml-1">{error}</span>
                </div>
            )}
            
            {optimizedRoute.length > 0 && 
                <RouteDisplay 
                route={optimizedRoute} 
                userLocation={userLocation}
                onStopUpdate={handleStopUpdate}
                onExport={handleExport}
                />
            }
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
