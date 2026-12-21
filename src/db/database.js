import { auth, loadFirestore } from "../firebase";

// Firestore downloads on first use. The account is fixed before that wait, and nothing runs
// if someone else signed in meanwhile, so data never lands in (or comes from) another account.
const firestoreFor = async (user) => {
  const firestore = await loadFirestore();
  if (auth.currentUser?.uid !== user.uid) {
    throw new Error("You switched accounts while this was running. Please try again.");
  }
  return firestore;
};

// expectedUid: the account a slow operation (like AI parsing) started for. If the user switched
// accounts meanwhile, nothing is written, so one person's résumé never lands in another's account.
export const createResume = async (resumeData, { expectedUid } = {}) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, getDoc, serverTimestamp } = await firestoreFor(user);
  if (expectedUid && user.uid !== expectedUid) {
    throw new Error("You switched accounts while this was running. Please try again.");
  }

  const resumeRef = doc(db, "users", user.uid, "resume", "data");
  const classicSettingsRef = doc(
    db,
    "users",
    user.uid,
    "classicSettings",
    "data"
  );
  const sidebarSettingsRef = doc(
    db,
    "users",
    user.uid,
    "sidebarSettings",
    "data"
  );
  const standardSettingRef = doc(
    db,
    "users",
    user.uid,
    "standardSettings",
    "data"
  );

  const defaultSettings = {};

  await setDoc(resumeRef, {
    gmail: user.email,
    createdOn: serverTimestamp(),
    updatedOn: serverTimestamp(),
    ...resumeData,
  });

  const [classicSnap, sidebarSnap, standardSnap] = await Promise.all([
    getDoc(classicSettingsRef),
    getDoc(sidebarSettingsRef),
    getDoc(standardSettingRef),
  ]);

  if (!classicSnap.exists()) {
    await setDoc(classicSettingsRef, {
      ...defaultSettings,
      createdOn: serverTimestamp(),
    });
  }

  if (!sidebarSnap.exists()) {
    await setDoc(sidebarSettingsRef, {
      ...defaultSettings,
      createdOn: serverTimestamp(),
    });
  }

  if (!standardSnap.exists()) {
    await setDoc(standardSettingRef, {
      ...defaultSettings,
      createdOn: serverTimestamp(),
    });
  }
};

export const updateResume = async (updatedFields) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, updateDoc, serverTimestamp } = await firestoreFor(user);

  const resumeRef = doc(db, "users", user.uid, "resume", "data");
  await updateDoc(resumeRef, {
    ...updatedFields,
    updatedOn: serverTimestamp(),
  });
};

export const getResumeData = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const resumeRef = doc(db, "users", user.uid, "resume", "data");
  const snapshot = await getDoc(resumeRef);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editClassicSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "classicSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getClassicSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "classicSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editSidebarSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "sidebarSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getSidebarSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "sidebarSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

export const editStandardSettings = async (settings) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, serverTimestamp } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "standardSettings", "data");
  await setDoc(ref, { ...settings, updatedOn: serverTimestamp() });
};

export const getStandardSettings = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  const ref = doc(db, "users", user.uid, "standardSettings", "data");
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? snapshot.data() : null;
};

// File upload management functions
// `id` is the Cloudinary file ID; links are created on demand because résumés are private.
export const saveUploadedFile = async (fileData) => {
  const user = auth.currentUser;
  // The file belongs to the account that uploaded it; never attach it to whoever is signed in now.
  if (!user || user.uid !== fileData.userId) {
    throw new Error("You were signed out during the upload. Please sign in and upload again.");
  }
  const { db, doc, setDoc, arrayUnion } = await firestoreFor(user);

  const entry = {
    id: fileData.fileId,
    fileName: fileData.fileName,
    uploadedAt: fileData.uploadedAt,
    fileSize: fileData.fileSize,
    fileType: fileData.fileType,
    userId: user.uid,
  };
  // One atomic write, so two first uploads at once can't overwrite each other.
  await setDoc(doc(db, "users", user.uid), { uploadedResumes: arrayUnion(entry) }, { merge: true });
};

// These functions are no longer needed since we're using only the uploadedResumes array

// Get user's uploaded resumes from user document
export const getUserUploadedResumes = async () => {
  const user = auth.currentUser;
  if (!user) return [];
  const { db, doc, getDoc } = await firestoreFor(user);

  try {
    const userRef = doc(db, "users", user.uid);
    const userDoc = await getDoc(userRef);

    if (userDoc.exists()) {
      const userData = userDoc.data();
      return userData.uploadedResumes || [];
    }
    return [];
  } catch (error) {
    console.error("Error getting uploaded resumes:", error);
    return [];
  }
};

// Delete uploaded resume
export const deleteUploadedResume = async (resumeId) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, getDoc, updateDoc, arrayRemove } = await firestoreFor(user);

  try {
    // Get current user data
    const userRef = doc(db, "users", user.uid);
    const userDoc = await getDoc(userRef);

    if (userDoc.exists()) {
      const userData = userDoc.data();
      const uploadedResumes = userData.uploadedResumes || [];

      // Find and remove the resume
      const resumeToDelete = uploadedResumes.find(
        (resume) => resume.id === resumeId
      );
      if (resumeToDelete) {
        await updateDoc(userRef, {
          uploadedResumes: arrayRemove(resumeToDelete),
        });
      }
    }
  } catch (error) {
    console.error("Error deleting uploaded resume:", error);
    throw error;
  }
};

// User profile image management functions
// Returns the photo URL it replaced, if any.
export const updateUserProfileImage = async (imgUrl) => {
  const user = auth.currentUser;
  if (!user) return;
  const { db, doc, setDoc, getDoc, serverTimestamp } = await firestoreFor(user);

  try {
    const userRef = doc(db, "users", user.uid);

    // Check if user document exists, if not create it
    const userDoc = await getDoc(userRef);
    const previousImgUrl = userDoc.exists() ? userDoc.data().imgUrl ?? null : null;
    // Merge, so a résumé upload saved at the same moment is never erased.
    await setDoc(
      userRef,
      { imgUrl, updatedAt: serverTimestamp(), ...(userDoc.exists() ? {} : { createdAt: serverTimestamp() }) },
      { merge: true }
    );
    return previousImgUrl;
  } catch (error) {
    console.error("Error updating user profile image:", error);
    throw error;
  }
};

// Photo URLs currently saved on the profile and the résumé.
export const getSavedPhotoUrls = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);
  const [profile, resume] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "users", user.uid, "resume", "data")),
  ]);
  return [profile, resume].map((snap) => (snap.exists() ? snap.data().imgUrl ?? null : null));
};

// Get user profile data including image URL
export const getUserProfile = async () => {
  const user = auth.currentUser;
  if (!user) return null;
  const { db, doc, getDoc } = await firestoreFor(user);

  try {
    const userRef = doc(db, "users", user.uid);
    const userDoc = await getDoc(userRef);

    if (userDoc.exists()) {
      return userDoc.data();
    }
    return null;
  } catch (error) {
    console.error("Error getting user profile:", error);
    return null;
  }
};
