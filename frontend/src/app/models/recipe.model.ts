// TODO: define recipe interface
export interface Recipe {
  _id: string;
  tiktokUrl: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  // fields to be defined when schema is ready
}
