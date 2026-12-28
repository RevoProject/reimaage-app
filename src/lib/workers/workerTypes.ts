export type WorkerJobType = 'flood-fill' | 'filter' | 'feather-mask' | 'expand-mask' | 'contract-mask' | 'thumbnail';

export interface WorkerJob {
  id: string;
  type: WorkerJobType;
  data: any;
}

export interface WorkerSuccessResponse {
  id: string;
  type: 'success';
  result: any;
}

export interface WorkerErrorResponse {
  id: string;
  type: 'error';
  error: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;
