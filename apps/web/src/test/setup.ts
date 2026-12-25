import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

// Pages load the course on demand, which is slow on a busy machine.
configure({ asyncUtilTimeout: 5000 });
