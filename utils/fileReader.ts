
// This script relies on the xlsx library being loaded from a CDN in index.html
// So we declare the global `XLSX` variable to satisfy TypeScript
declare var XLSX: any;

export const parseExcelFile = (file: File): Promise<string[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event: ProgressEvent<FileReader>) => {
      try {
        if (!event.target?.result) {
          return reject(new Error("Failed to read file."));
        }
        const data = new Uint8Array(event.target.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert sheet to JSON, assuming first row is header
        const json: any[] = XLSX.utils.sheet_to_json(worksheet);

        if (json.length === 0) {
            return resolve([]);
        }

        // Find the correct header key, case-insensitively
        const header = Object.keys(json[0]);
        const addressKey = header.find(key => key.toLowerCase().trim() === 'endereço completo');

        if (!addressKey) {
            return reject(new Error('Coluna "Endereço Completo" não encontrada na planilha.'));
        }

        const addresses = json
          .map((row) => row[addressKey])
          .filter((address): address is string => typeof address === 'string' && address.trim() !== '');
        
        resolve(addresses);
      } catch (err) {
        reject(new Error("Erro ao processar o arquivo Excel. Verifique se o formato está correto."));
      }
    };

    reader.onerror = () => {
      reject(new Error("Error reading the file."));
    };

    reader.readAsArrayBuffer(file);
  });
};
