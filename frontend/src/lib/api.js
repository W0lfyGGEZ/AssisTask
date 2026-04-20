import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("assistask_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use(
    (r) => r,
    (err) => {
        if (err?.response?.status === 401) {
            localStorage.removeItem("assistask_token");
            localStorage.removeItem("assistask_user");
            if (window.location.pathname !== "/" && !window.location.pathname.startsWith("/auth/")) {
                window.location.href = "/";
            }
        }
        return Promise.reject(err);
    }
);
