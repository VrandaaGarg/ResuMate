import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { watchProfile } from "../db/database";
import { useAuth } from "./AuthContext";
import { ProfileContext } from "./ProfilePhotoContext";

const empty = { photo: "", uploads: [], loading: false };
const pending = { ...empty, loading: true };

export default function ProfileProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [profile, setProfile] = useState({ uid, ...pending });
  if (profile.uid !== uid) setProfile({ uid, ...pending });

  useEffect(() => {
    if (!uid) return;
    return watchProfile(uid, (data) => setProfile({ uid, ...data, loading: false }), (error) => {
      console.error("Failed to load account details:", error);
      setProfile({ uid, ...empty });
      toast.error("Couldn’t load your photo and files. Reload to try again.");
    });
  }, [uid]);

  const value = !uid ? empty : profile.uid === uid ? profile : pending;
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
