import React, { useState } from "react";
import { auth, database } from "./firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { ref as dbRef, set } from "firebase/database";
import "./UserRegister.css";

const initialState = {
  name: "",
  age: "",
  gender: "",
  contact: "",
  aadhar: "",
  email: "",
  password: "",
  govIdUrl: "",
};

function UserRegister() {
  const [form, setForm] = useState(initialState);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");



  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        form.email,
        form.password
      );
      const userId = userCredential.user.uid;
      // Store user data in Realtime Database
      await set(dbRef(database, `Location_tracking_system/users/${userId}`), {
        name: form.name,
        age: form.age,
        gender: form.gender,
        contact: form.contact,
        aadhar: form.aadhar,
        email: form.email,
        govIdUrl: form.govIdUrl,
      });
      setSuccess("Registration successful! You can now log in.");
      setForm(initialState);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="register-container">
      <form className="register-form" onSubmit={handleSubmit}>
        <h2>User Registration</h2>
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}
        <input
          type="text"
          name="name"
          placeholder="Name"
          value={form.name}
          onChange={handleChange}
          required
        />
        <input
          type="number"
          name="age"
          placeholder="Age"
          value={form.age}
          onChange={handleChange}
          required
        />
        <select
          name="gender"
          value={form.gender}
          onChange={handleChange}
          required
        >
          <option value="">Select Gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
        <input
          type="text"
          name="contact"
          placeholder="Contact Info"
          value={form.contact}
          onChange={handleChange}
          required
        />
        <input
          type="text"
          name="aadhar"
          placeholder="Aadhar Number"
          value={form.aadhar}
          onChange={handleChange}
          required
        />
        <input
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          required
        />
        <input
          type="password"
          name="password"
          placeholder="Password"
          value={form.password}
          onChange={handleChange}
          required
        />
        <div className="file-label">
          <strong>Upload Government ID (PDF, image, etc.):</strong>
          <div style={{ margin: '0.5rem 0' }}>
            {/* <button type="button" onClick={() => window.open('https://drive.google.com/drive/my-drive', '_blank')}>Upload to Google Drive</button>
            <span style={{ margin: '0 0.5rem' }}>|</span>
            <button type="button" onClick={() => window.open('https://www.dropbox.com/home', '_blank')}>Upload to Dropbox</button> */}
          </div>
          <input
            type="url"
            name="govIdUrl"
            placeholder="Paste shareable link here after upload"
            value={form.govIdUrl}
            onChange={handleChange}
            required
          />
        </div>
        {form.govIdUrl && (
          <div className="success">
            Document link saved! <a href={form.govIdUrl} target="_blank" rel="noopener noreferrer">View Document</a>
          </div>
        )}
        <button type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register"}
        </button>
      </form>
    </div>
  );
}

export default UserRegister;
