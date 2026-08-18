
(function() {
  const profile = {
    "id": "darshan-profile-1",
    "fullName": "Darshan V Sunkanur",
    "firstName": "Darshan",
    "lastName": "V Sunkanur",
    "email": "darshan@example.com",
    "phone": "+91 97412 32661",
    "country": "India",
    "technicalAnswers": { "ticketPrioritization": "When a P0 comes in, I triage by impact and focus resources on the P0 first." },
    "customAnswers": {}
  };
  chrome.storage.local.set({
    developerMode: true,
    pipelineInspector: true,
    profiles: [profile],
    activeProfileId: profile.id,
    activeProfile: profile
  });
  console.log("Seeded profile unconditionally!");
})();
