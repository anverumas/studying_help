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
  const body = JSON.stringify({
    name: profileName.value.trim(),
    class: profileClass.value.trim()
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

function addClassField(subjectName, subjectId, review = '') {
  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.subjectId = subjectId;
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
  let saveMessageTimer;

  element.appendChild(row);
  row.appendChild(input);
  row.appendChild(reviewContainer);
  reviewContainer.appendChild(reviewInput);
  reviewContainer.appendChild(saveButton);
  reviewContainer.appendChild(saveMessage);

  function showSaveMessage(message, isError = false) {
    clearTimeout(saveMessageTimer);
    saveMessage.textContent = message;
    saveMessage.className = `save-message ${isError ? 'save-message-error' : 'save-message-success'} visible`;

    if (message !== 'Saving...') {
      saveMessageTimer = setTimeout(() => {
        saveMessage.className = 'save-message';
        saveMessage.textContent = '';
      }, 1500);
    }
  }

  function saveSubject() {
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
    const isSaved = subjectId !== undefined;
    showSaveMessage('Saving...');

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
        showSaveMessage('Review saved');
        if (!isSaved) {
          return response.json().then(data => {
            subjectId = data.id;
            row.dataset.subjectId = data.id;
          });
        }
      } else {
        console.log(isSaved ? 'Failed to update subject' : 'Failed to save subject');
        showSaveMessage(isSaved ? 'Failed to save review' : 'Enter a subject name first', true);
      }
    })
    .catch(error => {
      console.log('Error:', error);
      showSaveMessage('Failed to save review', true);
    });
  }

  input.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      saveSubject();
    }
  });
  saveButton.addEventListener('click', saveSubject);

  timesClassAdd += 1;
  let markSelect = document.createElement('select');
  markSelect.className = 'mark';
  markSelect.innerHTML = all_Marks;
  row.appendChild(markSelect);
  attachMarkChangeHandler(markSelect, row);

  let deleteButton = document.createElement('button');
  deleteButton.className = 'deleteButton';
  row.appendChild(deleteButton);
  deleteButton.textContent = 'X';
  deleteButton.addEventListener('click', function () {
      fetch(`/subjects/${subjectId}`, {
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