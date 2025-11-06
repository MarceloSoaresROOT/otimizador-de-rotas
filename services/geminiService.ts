import { GoogleGenAI, Type } from "@google/genai";
import { Stop } from '../types';

// FIX: Initialize GoogleGenAI with API Key from environment variables.
const ai = new GoogleGenAI({apiKey: process.env.API_KEY!});

export const getOptimizedRoute = async (addresses: string[], startLocation: { lat: number; lng: number }): Promise<Stop[]> => {
    const prompt = `
    Você é um especialista em otimização de rotas. Dado um ponto de partida e uma lista de endereços de destino no Brasil, você deve determinar a rota mais eficiente para um veículo de entrega.
    Primeiro, geocodifique cada endereço para obter sua latitude e longitude.
    Em seguida, calcule a ordem de viagem ideal para os destinos, começando do ponto de partida.
    Finalmente, retorne o resultado como um array JSON de objetos. Cada objeto no array deve representar uma parada na rota otimizada e deve ter as seguintes propriedades: 'address' (string), 'lat' (número) e 'lng' (número).
    O valor da propriedade 'address' no JSON de resposta deve ser exatamente o mesmo que o endereço de entrada correspondente.
    Não inclua o ponto de partida na lista de paradas retornada.

    Ponto de partida: { "lat": ${startLocation.lat}, "lng": ${startLocation.lng} }
    Endereços para otimizar: ${JSON.stringify(addresses)}
    `;

    const responseSchema = {
        type: Type.ARRAY,
        items: {
            type: Type.OBJECT,
            properties: {
                address: { type: Type.STRING, description: "O endereço original da lista de entrada." },
                lat: { type: Type.NUMBER, description: "A latitude do endereço." },
                lng: { type: Type.NUMBER, description: "A longitude do endereço." },
            },
            required: ["address", "lat", "lng"],
        },
    };

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-pro",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
            },
        });

        const jsonText = response.text.trim();
        // The response is expected to be a JSON string of an array of objects.
        const optimizedStops: { address: string; lat: number; lng: number; }[] = JSON.parse(jsonText);
        
        // Map the result to the Stop type, initializing status and other fields.
        const route: Stop[] = optimizedStops.map(stop => ({
            ...stop,
            status: 'Pendente',
            notes: '',
            photos: [],
        }));

        return route;

    } catch (error) {
        console.error("Erro ao chamar a API Gemini:", error);
        if (error instanceof Error && error.message.includes('JSON')) {
             throw new Error("A IA retornou uma resposta em formato inválido. Tente novamente.");
        }
        throw new Error("Não foi possível gerar a rota otimizada com a IA. Verifique sua chave de API e os endereços fornecidos.");
    }
};
