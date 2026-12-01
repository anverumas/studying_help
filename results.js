const resultsBody = document.querySelector('#results-body');

Promise.all([fetch('/profile'), fetch('/results')])
  .then(([profileResponse, resultsResponse]) => {
    if (!profileResponse.ok) {
      throw new Error(`Failed to load profile (${profileResponse.status})`);
    }
    if (!resultsResponse.ok) {
      throw new Error(`Failed to load results (${resultsResponse.status})`);
    }
    return Promise.all([profileResponse.json(), resultsResponse.json()]);
  })
  .then(([profile, results]) => {
    resultsBody.replaceChildren();

    results.forEach(result => {
      const row = document.createElement('tr');
      const subjectCell = document.createElement('td');
      const reviewCell = document.createElement('td');
      const markCell = document.createElement('td');
      const nameCell = document.createElement('td');
      const classCell = document.createElement('td');
      const submittedCell = document.createElement('td');

      subjectCell.textContent = result.name;
      reviewCell.textContent = result.review ?? '';
      markCell.textContent = result.grade ?? '-';
      nameCell.textContent = profile.name || '—';
      classCell.textContent = profile.class || '—';
      submittedCell.textContent = result.submitted_at || '—';

      row.appendChild(subjectCell);
      row.appendChild(reviewCell);
      row.appendChild(markCell);
      row.appendChild(nameCell);
      row.appendChild(classCell);
      row.appendChild(submittedCell);
      resultsBody.appendChild(row);
    });
  })
  .catch(error => {
    console.error('Loading results error:', error);
  });
