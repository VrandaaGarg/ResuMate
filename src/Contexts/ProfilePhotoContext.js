import { createContext, useContext } from "react";

export const ProfileContext = createContext(null);

export const useProfilePhoto = () => useContext(ProfileContext)?.photo ?? "";
export const useAccountProfile = () => useContext(ProfileContext);
