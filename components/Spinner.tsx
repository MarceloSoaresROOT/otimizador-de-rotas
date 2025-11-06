import React from 'react';

interface SpinnerProps {
  message: string;
}

const Spinner: React.FC<SpinnerProps> = ({ message }) => {
  return (
    <div className="flex flex-col items-center justify-center p-4 my-6">
      <div className="w-12 h-12 border-4 border-cyan-400 border-t-transparent border-solid rounded-full animate-spin"></div>
      {message && <p className="mt-4 text-lg text-gray-300">{message}</p>}
    </div>
  );
};

export default Spinner;
