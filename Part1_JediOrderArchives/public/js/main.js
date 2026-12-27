// Front-end code for every page: the Add / Edit form, the input checks and the delete question.
//
// The buttons carry their information in data- attributes (read with button.dataset):
//   data-mode     "add", "edit" or "delete"
//   data-title    heading of the form
//   data-action   address the form is sent to
//   data-record   (edit) the values of the row as JSON
//   data-name     (delete) the name shown in the question

// The message is in the URL (?success=...). Remove it, so a refresh does not show it again.
if (location.search.includes('success=') || location.search.includes('error=')) {
  history.replaceState(null, '', location.pathname);
}

// ---------- Add / Edit form ----------
const formModalElement = document.getElementById('formModal');

if (formModalElement) {
  const formModal = new bootstrap.Modal(formModalElement);
  const form = document.getElementById('recordForm');
  const formTitle = document.getElementById('formTitle');
  const errorBox = document.getElementById('formErrors');

  // Opens the form. record is null for "Add" and the row data for "Edit".
  function openForm(button, record) {
    form.reset();
    clearErrors();
    formTitle.textContent = button.dataset.title;
    form.action = button.dataset.action;

    // Show all dropdown options again (one may have been hidden last time)
    form.querySelectorAll('option').forEach(function (option) {
      option.hidden = false;
      option.disabled = false;
    });

    if (record) {
      // Fill the inputs: the input named "jedi_name" gets record.jedi_name
      for (const field of form.elements) {
        const value = record[field.name];
        if (field.name && value !== null && value !== undefined) {
          field.value = value;
        }
      }

      // Jedi page: a Jedi must not be in their own "Master" list
      form.querySelectorAll('select[data-hide-self]').forEach(function (select) {
        const ownId = String(record[select.dataset.hideSelf]);
        for (const option of select.options) {
          if (option.value === ownId) {
            option.hidden = true;
            option.disabled = true;
          }
        }
      });
    }
    // Tells the page that the form is filled (the Missions page uses this)
    form.dispatchEvent(new Event('form-opened'));
    formModal.show();
  }

  function clearErrors() {
    errorBox.classList.add('d-none');
    errorBox.innerHTML = '';
    form.querySelectorAll('.field-bad').forEach(function (field) {
      field.classList.remove('field-bad');
    });
  }

  // The error message for one invalid input, for example "Name is required."
  function errorMessage(field) {
    const label = form.querySelector('label[for="' + field.id + '"]');
    const name = label ? label.textContent.replace('*', '').trim() : field.name;

    if (field.validity.valueMissing) {
      return name + ' is required.';
    }
    if (field.validity.tooShort) {
      return name + ' must be at least ' + field.minLength + ' characters.';
    }
    if (field.validity.tooLong) {
      return name + ' cannot be longer than ' + field.maxLength + ' characters.';
    }
    if (field.validity.rangeUnderflow || field.validity.rangeOverflow) {
      return name + ' must be between ' + field.min + ' and ' + field.max + '.';
    }
    if (field.validity.stepMismatch || field.validity.badInput) {
      return name + ' must be a whole number.';
    }
    return name + ' is not valid.';
  }

  // Check the inputs before the form is sent to the server
  form.addEventListener('submit', function (event) {
    clearErrors();
    const messages = [];

    for (const field of form.elements) {
      if (!field.name) {
        continue;
      }
      // Remove spaces at the start and end, so "   " does not count as a value
      if (field.tagName === 'TEXTAREA' || field.type === 'text') {
        field.value = field.value.trim();
      }
      if (!field.checkValidity()) {
        messages.push(errorMessage(field));
        field.classList.add('field-bad');
      }
    }

    if (messages.length > 0) {
      event.preventDefault(); // do not send the form
      let html = '<strong><i class="bi bi-exclamation-circle"></i> Please correct the following errors:</strong><ul class="mb-0 mt-1">';
      messages.forEach(function (message) {
        html += '<li>' + message + '</li>';
      });
      html += '</ul>';
      errorBox.innerHTML = html;
      errorBox.classList.remove('d-none');
    }
  });

  document.querySelectorAll('[data-mode="add"]').forEach(function (button) {
    button.addEventListener('click', function () {
      openForm(button, null);
    });
  });

  document.querySelectorAll('[data-mode="edit"]').forEach(function (button) {
    button.addEventListener('click', function () {
      openForm(button, JSON.parse(button.dataset.record));
    });
  });
}

// ---------- Delete confirmation ----------
const deleteModalElement = document.getElementById('deleteModal');

if (deleteModalElement) {
  const deleteModal = new bootstrap.Modal(deleteModalElement);

  document.querySelectorAll('[data-mode="delete"]').forEach(function (button) {
    button.addEventListener('click', function () {
      document.getElementById('deleteName').textContent = '"' + button.dataset.name + '"';
      document.getElementById('deleteForm').action = button.dataset.action;

      // Extra warning about what else is deleted (the Jedi page has one)
      const warning = document.getElementById('deleteWarning');
      warning.textContent = button.dataset.warning || '';
      warning.classList.toggle('d-none', !button.dataset.warning);

      deleteModal.show();
    });
  });
}
