import React, { useState, useCallback } from 'react';
import { UploadCloudIcon, FileIcon, XIcon } from './Icons';

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      setSelectedFile(file);
      onFileSelect(file);
    } else {
      setSelectedFile(null);
      onFileSelect(null);
    }
  };

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files[0]) {
      const file = event.dataTransfer.files[0];
      if (file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || file.type === "application/vnd.ms-excel") {
        setSelectedFile(file);
        onFileSelect(file);
      } else {
        alert("Por favor, carregue um arquivo Excel válido (.xlsx, .xls).");
      }
    }
  }, [onFileSelect]);

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };
  
  const clearFile = () => {
      setSelectedFile(null);
      onFileSelect(null);
      // Reset the file input so the same file can be selected again
      const fileInput = document.getElementById('file-upload') as HTMLInputElement;
      if (fileInput) {
          fileInput.value = "";
      }
  }

  if (selectedFile) {
    return (
      <div className="flex items-center justify-between bg-gray-700 p-4 rounded-lg">
        <div className="flex items-center min-w-0">
            <FileIcon className="w-6 h-6 mr-3 text-cyan-400 flex-shrink-0" />
            <span className="font-medium truncate">{selectedFile.name}</span>
        </div>
        <button onClick={clearFile} className="text-gray-400 hover:text-white ml-4">
          <XIcon className="w-6 h-6" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
        ${isDragging ? 'border-cyan-400 bg-gray-700' : 'border-gray-600 hover:border-cyan-500 bg-gray-800/50'}`}
    >
      <input
        type="file"
        id="file-upload"
        className="hidden"
        accept=".xlsx, .xls"
        onChange={handleFileChange}
      />
      <label htmlFor="file-upload" className="flex flex-col items-center cursor-pointer">
        <UploadCloudIcon className="w-12 h-12 text-gray-500 mb-4" />
        <span className="font-semibold text-cyan-400">Clique para carregar</span>
        <span className="text-gray-400 mt-1">ou arraste e solte</span>
        <p className="text-xs text-gray-500 mt-2">Arquivo Excel (.xlsx ou .xls)</p>
      </label>
    </div>
  );
};

export default FileUpload;