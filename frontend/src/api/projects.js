import { apiGet, apiRequest } from "./client";

export const getProjects = () => apiGet("projects");
export const getProjectCustomers = () => apiGet("projects/customer-options");
export const createProject = (project) => apiRequest("projects", { method: "POST", body: project });
export const updateProject = (id, fields) => apiRequest(`projects/${id}`, { method: "PATCH", body: fields });
export const closeProject = (id) => apiRequest(`projects/${id}/close`, { method: "POST" });
