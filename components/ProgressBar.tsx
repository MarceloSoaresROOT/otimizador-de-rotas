import React from 'react';

interface ProgressBarProps {
  progress: number;
  message: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ progress, message }) => {
  return (
    <div className="flex flex-col items-center justify-center p-4 my-6">
      <div className="w-full bg-gray-700 rounded-full h-2.5">
        <div 
          className="bg-cyan-500 h-2.5 rounded-full transition-all duration-300 ease-linear" 
          style={{ width: `${progress}%` }}
        ></div>
      </div>
      <div className="flex justify-between w-full text-sm text-gray-300 mt-2">
        <span className="font-medium">{message}</span>
        <span className="font-bold">{`${Math.round(progress)}%`}</span>
      </div>
    </div>
  );
};

export default ProgressBar;
