const element = document.querySelector('.textField'); 
const class_add = document.querySelector('#class_add'); 
const profileName = document.querySelector('#profile-name');
const profileClass = document.querySelector('#profile-class');
let timesClassAdd = 0; 
let profileSave = Promise.resolve();
const all_Marks =`
    <option value=" "></option>
    <option value="5">5</option>
    <option value="4">4</option>
    <option value="3">3</option>
    <option value="2">2</option>
    <option value="1">1</option>
  `

function saveProfile() {
  const name = profileName.value.trim();
  const className = profileClass.value.trim();
  const missingFields = [];

  if (!name) {
    missingFields.push('name');
  }
  if (!className) {
    missingFields.push('class');
  }
  if (missingFields.length > 0) {
    window.alert(`Please enter the missing ${missingFields.join(' and ')} before saving.`);
    return;
  }

  const body = JSON.stringify({
    name,
    class: className
  });

  profileSave = profileSave
    .then(() => fetch('/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body
    }))
    .then(response => {
      if (!response.ok) {
        throw new Error(`Failed to save profile (${response.status})`);
      }
    })
    .catch(error => {
      console.error('Error saving profile:', error);
    });
}

fetch('/profile')
  .then(response => {
    if (!response.ok) {
      throw new Error(`Failed to load profile (${response.status})`);
    }
    return response.json();
  })
  .then(profile => {
    profileName.value = profile.name;
    profileClass.value = profile.class;
  })
  .catch(error => {
    console.error('Loading profile error:', error);
  });

profileName.addEventListener('change', saveProfile);
profileClass.addEventListener('change', saveProfile);

const saveMessageTimers = new WeakMap();

function showSaveMessage(saveMessage, message, isError = false) {
  clearTimeout(saveMessageTimers.get(saveMessage));
  saveMessage.textContent = message;
  saveMessage.className = `save-message ${isError ? 'save-message-error' : 'save-message-success'} visible`;

  if (message !== 'Saving...') {
    const timer = setTimeout(() => {
      saveMessage.className = 'save-message';
      saveMessage.textContent = '';
      saveMessageTimers.delete(saveMessage);
    }, 1500);
    saveMessageTimers.set(saveMessage, timer);
  }
}

function saveSubject(input, reviewInput, saveMessage, row) {
  const name = input.value.trim();
  const review = reviewInput.value.trim();
  const missingFields = [];
  if (!name) {
    missingFields.push('subject');
  }
  if (!review) {
    missingFields.push('review');
  }
  if (missingFields.length > 0) {
    window.alert(`Please enter the missing ${missingFields.join(' and ')} before saving.`);
    return;
  }

  const body = JSON.stringify({
    name,
    review
  });
  const subjectId = row.dataset.subjectId
    ? parseInt(row.dataset.subjectId)
    : undefined;
  const isSaved = Number.isInteger(subjectId);
  showSaveMessage(saveMessage, 'Saving...');

  fetch(isSaved ? `/subjects/${subjectId}` : '/subjects', {
    method: isSaved ? 'PUT' : 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body
  })
  .then(response => {
    if (response.status === (isSaved ? 200 : 201)) {
      console.log(isSaved ? 'Subject updated' : 'Subject saved');
      showSaveMessage(saveMessage, 'Review saved');
      if (!isSaved) {
        return response.json().then(data => {
          row.dataset.subjectId = data.id;
        });
      }
    } else {
      console.log(isSaved ? 'Failed to update subject' : 'Failed to save subject');
      showSaveMessage(saveMessage, isSaved ? 'Failed to save review' : 'Enter a subject name first', true);
    }
  })
  .catch(error => {
    console.log('Error:', error);
    showSaveMessage(saveMessage, 'Failed to save review', true);
  });
}

function addClassField(subjectName, subjectId, review = '') {
  const row = document.createElement('div');
  row.className = 'row';
  if (subjectId !== undefined) {
    row.dataset.subjectId = subjectId;
  }
  const input = document.createElement('input');
  input.placeholder = 'subject';
  input.value = subjectName ?? '';
  const reviewInput = document.createElement('textarea');
  reviewInput.className = 'review-input';
  reviewInput.placeholder = 'review';
  reviewInput.value = review ?? '';
  const reviewContainer = document.createElement('div');
  reviewContainer.className = 'review-container';
  const saveButton = document.createElement('button');
  saveButton.type = 'button';
  saveButton.className = 'save-button';
  saveButton.textContent = 'Save';
  const saveMessage = document.createElement('span');
  saveMessage.className = 'save-message';
  saveMessage.setAttribute('role', 'status');
  saveMessage.setAttribute('aria-live', 'polite');
  const rowActions = document.createElement('div');
  rowActions.className = 'row-actions';
  const deleteButton = document.createElement('button');
  deleteButton.className = 'deleteButton';
  deleteButton.textContent = 'X';

  element.appendChild(row);
  row.appendChild(input);
  row.appendChild(reviewContainer);
  reviewContainer.appendChild(reviewInput);

  input.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      saveSubject(input, reviewInput, saveMessage, row);
    }
  });
  saveButton.addEventListener('click', function() {
    saveSubject(input, reviewInput, saveMessage, row);
  });

  timesClassAdd += 1;
  let markSelect = document.createElement('select');
  markSelect.className = 'mark';
  markSelect.innerHTML = all_Marks;
  row.appendChild(markSelect);
  attachMarkChangeHandler(markSelect, row);
  row.appendChild(rowActions);
  rowActions.appendChild(saveButton);
  rowActions.appendChild(saveMessage);
  rowActions.appendChild(deleteButton);
  deleteButton.addEventListener('click', function () {
    const savedSubjectId = row.dataset.subjectId
      ? parseInt(row.dataset.subjectId)
      : undefined;

    if (!Number.isInteger(savedSubjectId)) {
      row.remove();
      return;
    }

    fetch(`/subjects/${savedSubjectId}`, {
      method: 'DELETE'
    })
    .then(response => {
      if (response.status === 200) {
        row.remove();
      }
    });
  });

}
function attachMarkChangeHandler(select, row) {
  select.addEventListener('change', function(event) {
    const grade = parseInt(event.target.value);
    if (!Number.isInteger(grade)) {
      return;
    }

    const associatedSubjectId = parseInt(row.dataset.subjectId);
    if (!Number.isInteger(associatedSubjectId)) {
      console.log('Save the subject before adding a mark');
      return;
    }

    const existingMarkId = select.dataset.markId;
    const updatingMark = existingMarkId !== undefined;

    fetch(updatingMark ? `/marks/${existingMarkId}` : '/marks', {
      method: updatingMark ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        subject_id: associatedSubjectId,
        grade: grade
      })
    })
    .then(response => {
      if (updatingMark && response.status === 200) {
        console.log('Mark updated');
      } else if (!updatingMark && response.status === 201) {
        console.log('Mark saved');
        return response.json().then(data => {
          select.dataset.markId = data.id;
        });
      } else {
        console.log(updatingMark ? 'Failed to update mark' : 'Failed to save mark');
      }
    })
    .catch(error => {
      console.log('Error:', error);
    });
  });
}

function addMarkField(row, subjectId, grade, markId) {
  const select = row.querySelector(':scope > select.mark');
  if (!select) {
    return;
  }
  select.value = grade ?? ' ';
  if (markId !== undefined) {
    select.dataset.markId = markId;
  }
}




fetch('/subjects')
  .then(response => response.json())
  .then(subjects => {
    subjects.forEach(subject => {
      addClassField(subject.name, subject.id, subject.review);
    });
    return fetch('/marks')
  .then(response => response.json())
.then(marks => {
  const rows = document.querySelectorAll('.row');
  marks.forEach((mark) => {
  rows.forEach((row) => {
    if (parseInt(row.dataset.subjectId) === mark.subject_id) {
      addMarkField(row, mark.subject_id, mark.grade, mark.id);
    }
  });
});
})
  })
  .catch(error => {
    console.log('Loading error:', error);
    
});

class_add.addEventListener('click', function () {
  addClassField('');
});