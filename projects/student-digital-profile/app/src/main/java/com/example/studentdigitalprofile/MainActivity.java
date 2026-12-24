package com.example.studentdigitalprofile;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.provider.MediaStore;
import android.view.View;
import android.widget.AdapterView;
import android.widget.ImageView;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.content.ContextCompat;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.google.android.material.imageview.ShapeableImageView;
import com.google.android.material.progressindicator.LinearProgressIndicator;
import com.google.android.material.switchmaterial.SwitchMaterial;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends AppCompatActivity {
    private static final int PICK_IMAGE_REQUEST = 24;
    private static final int PICK_AUDIO_REQUEST = 25;
    private static final String PREFS = "digital_profile_preferences";
    private static final String PREF_DARK_MODE = "dark_mode";

    private TextInputLayout nameLayout;
    private TextInputLayout groupLayout;
    private TextInputLayout phoneLayout;
    private TextInputLayout emailLayout;
    private TextInputEditText nameInput;
    private TextInputEditText groupInput;
    private TextInputEditText phoneInput;
    private TextInputEditText emailInput;
    private TextInputEditText aboutInput;
    private Spinner courseSpinner;
    private Spinner specialtySpinner;
    private RadioGroup studyFormGroup;
    private ChipGroup skillsGroup;
    private ShapeableImageView avatarImage;
    private TextView characterCountText;
    private TextView warningText;
    private TextView resultText;
    private TextView readinessLabel;
    private TextView audioStatusText;
    private LinearProgressIndicator readinessProgress;
    private MaterialButton copyButton;
    private SwitchMaterial themeSwitch;
    private String selectedAudioName = "";
    private String currentProfileText = "";
    private JsonDatabase database;
    private TextInputEditText projectsInput;
    private TextInputEditText experienceInput;
    private String audioUriValue = "";
    private String photoUriValue = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        applySavedTheme();
        super.onCreate(savedInstanceState);
        database = new JsonDatabase(this);
        if (database.session().isEmpty()) { finish(); return; }
        setContentView(R.layout.activity_main);

        bindViews();
        configureSystemBars();
        configureControls();
        resetForm();
        restoreProfile();
        View root = findViewById(R.id.root_scroll);
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.systemBars()
                    | androidx.core.view.WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        });
        root.setAlpha(0f);
        root.animate().alpha(1).setDuration(350).start();
    }

    private void applySavedTheme() {
        SharedPreferences preferences = getSharedPreferences(PREFS, MODE_PRIVATE);
        boolean darkMode = preferences.getBoolean(PREF_DARK_MODE, false);
        int desiredMode = darkMode
                ? AppCompatDelegate.MODE_NIGHT_YES
                : AppCompatDelegate.MODE_NIGHT_NO;
        if (AppCompatDelegate.getDefaultNightMode() != desiredMode) {
            AppCompatDelegate.setDefaultNightMode(desiredMode);
        }
    }

    private void bindViews() {
        nameLayout = findViewById(R.id.name_layout);
        groupLayout = findViewById(R.id.group_layout);
        phoneLayout = findViewById(R.id.phone_layout);
        emailLayout = findViewById(R.id.email_layout);
        nameInput = findViewById(R.id.name_input);
        groupInput = findViewById(R.id.group_input);
        phoneInput = findViewById(R.id.phone_input);
        emailInput = findViewById(R.id.email_input);
        aboutInput = findViewById(R.id.about_input);
        projectsInput = findViewById(R.id.projects_input);
        experienceInput = findViewById(R.id.experience_input);
        courseSpinner = findViewById(R.id.course_spinner);
        specialtySpinner = findViewById(R.id.specialty_spinner);
        studyFormGroup = findViewById(R.id.study_form_group);
        skillsGroup = findViewById(R.id.skills_group);
        avatarImage = findViewById(R.id.avatar_image);
        characterCountText = findViewById(R.id.character_count_text);
        warningText = findViewById(R.id.warning_text);
        resultText = findViewById(R.id.result_text);
        readinessLabel = findViewById(R.id.readiness_label);
        audioStatusText = findViewById(R.id.audio_status_text);
        readinessProgress = findViewById(R.id.readiness_progress);
        copyButton = findViewById(R.id.copy_button);
        themeSwitch = findViewById(R.id.theme_switch);
    }

    private void configureSystemBars() {
        boolean nightMode = (getResources().getConfiguration().uiMode
                & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        int background = ContextCompat.getColor(this, R.color.profile_background);
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(background);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = nightMode ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !nightMode) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }

    private void configureControls() {
        SharedPreferences preferences = getSharedPreferences(PREFS, MODE_PRIVATE);
        themeSwitch.setChecked(preferences.getBoolean(PREF_DARK_MODE, false));
        themeSwitch.setOnCheckedChangeListener((buttonView, isChecked) -> {
            preferences.edit().putBoolean(PREF_DARK_MODE, isChecked).apply();
            AppCompatDelegate.setDefaultNightMode(isChecked
                    ? AppCompatDelegate.MODE_NIGHT_YES
                    : AppCompatDelegate.MODE_NIGHT_NO);
        });

        findViewById(R.id.pick_photo_button).setOnClickListener(view -> openImagePicker());
        findViewById(R.id.pick_audio_button).setOnClickListener(view -> openAudioPicker());
        findViewById(R.id.show_profile_button).setOnClickListener(view -> showProfile());
        findViewById(R.id.reset_button).setOnClickListener(view -> new com.google.android.material.dialog.MaterialAlertDialogBuilder(this)
                .setTitle("Өрістер тазалансын ба?").setNegativeButton("Бас тарту", null)
                .setPositiveButton("Тазалау", (dialog, which) -> {
                    nameInput.setText(""); groupInput.setText(""); phoneInput.setText(""); emailInput.setText("");
                    aboutInput.setText(""); projectsInput.setText(""); experienceInput.setText("");
                    skillsGroup.clearCheck(); courseSpinner.setSelection(0); specialtySpinner.setSelection(0);
                    photoUriValue = ""; audioUriValue = ""; selectedAudioName = getString(R.string.audio_not_selected);
                    avatarImage.setImageResource(R.drawable.avatar_placeholder); audioStatusText.setText(selectedAudioName);
                    currentProfileText = ""; resultText.setText(R.string.profile_result_placeholder); copyButton.setEnabled(false);
                }).show());
        findViewById(R.id.save_resume_button).setOnClickListener(view -> {
            if (validateForm()) { showProfile(); if (saveProfile()) Toast.makeText(this, "Резюме аккаунтқа сақталды", Toast.LENGTH_SHORT).show(); }
        });
        findViewById(R.id.back_studio_button).setOnClickListener(view -> finish());
        findViewById(R.id.play_audio_button).setOnClickListener(view -> {
            if (audioUriValue.isEmpty()) { Toast.makeText(this, "Алдымен аудио таңдаңыз", Toast.LENGTH_SHORT).show(); return; }
            try { startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(audioUriValue), "audio/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }
            catch (android.content.ActivityNotFoundException e) { Toast.makeText(this, "Аудио ойнатқыш табылмады", Toast.LENGTH_SHORT).show(); }
        });
        copyButton.setOnClickListener(view -> copyProfile());

        TextInputEditText[] inputs = {
                nameInput,
                groupInput,
                phoneInput,
                emailInput,
                aboutInput
        };
        for (TextInputEditText input : inputs) {
            input.addTextChangedListener(new SimpleTextWatcher() {
                @Override
                public void afterTextChanged(android.text.Editable editable) {
                    updateCharacterCount();
                    updateReadiness();
                }
            });
        }

        AdapterView.OnItemSelectedListener spinnerListener = new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                updateReadiness();
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
                updateReadiness();
            }
        };
        courseSpinner.setOnItemSelectedListener(spinnerListener);
        specialtySpinner.setOnItemSelectedListener(spinnerListener);

        skillsGroup.setOnCheckedStateChangeListener((group, checkedIds) -> updateReadiness());
    }

    private void resetForm() {
        nameInput.setText(getString(R.string.default_name));
        groupInput.setText(getString(R.string.default_group));
        phoneInput.setText(getString(R.string.default_phone));
        emailInput.setText(getString(R.string.default_email));
        aboutInput.setText(getString(R.string.default_about));
        setSpinnerSelection(courseSpinner, getString(R.string.default_course));
        setSpinnerSelection(specialtySpinner, getString(R.string.default_specialty));
        studyFormGroup.check(R.id.daytime_radio);
        avatarImage.setImageResource(R.drawable.avatar_placeholder);
        avatarImage.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        selectedAudioName = getString(R.string.audio_not_selected);
        audioStatusText.setText(selectedAudioName);
        clearErrors();
        warningText.setText("");
        currentProfileText = "";
        resultText.setText(R.string.profile_result_placeholder);
        copyButton.setEnabled(false);
        updateCharacterCount();
        updateReadiness();
    }

    private void setSpinnerSelection(Spinner spinner, String value) {
        for (int index = 0; index < spinner.getCount(); index++) {
            Object item = spinner.getItemAtPosition(index);
            if (item != null && value.equals(item.toString())) {
                spinner.setSelection(index);
                return;
            }
        }
    }

    private void clearErrors() {
        nameLayout.setError(null);
        groupLayout.setError(null);
        phoneLayout.setError(null);
        emailLayout.setError(null);
    }

    private void openImagePicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        if (intent.resolveActivity(getPackageManager()) == null) {
            Toast.makeText(this, R.string.gallery_not_found, Toast.LENGTH_SHORT).show();
            return;
        }
        startActivityForResult(intent, PICK_IMAGE_REQUEST);
    }

    private void openAudioPicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("audio/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        if (intent.resolveActivity(getPackageManager()) == null) {
            Toast.makeText(this, R.string.audio_picker_not_found, Toast.LENGTH_SHORT).show();
            return;
        }
        startActivityForResult(intent, PICK_AUDIO_REQUEST);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_IMAGE_REQUEST && resultCode == RESULT_OK && data != null) {
            Uri imageUri = data.getData();
            if (imageUri != null) {
                photoUriValue = imageUri.toString();
                try { getContentResolver().takePersistableUriPermission(imageUri, Intent.FLAG_GRANT_READ_URI_PERMISSION); }
                catch (SecurityException ignored) { }
                avatarImage.setImageURI(imageUri);
                avatarImage.setScaleType(ImageView.ScaleType.CENTER_CROP);
            }
        } else if (requestCode == PICK_AUDIO_REQUEST && resultCode == RESULT_OK && data != null) {
            Uri audioUri = data.getData();
            if (audioUri != null) {
                audioUriValue = audioUri.toString();
                selectedAudioName = resolveAudioName(audioUri);
                audioStatusText.setText(getString(R.string.audio_selected, selectedAudioName));
                try {
                    getContentResolver().takePersistableUriPermission(
                            audioUri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                    );
                } catch (SecurityException ignored) {
                    // Some providers grant temporary read access only; showing the name still works.
                }
                Toast.makeText(this, R.string.audio_selected_toast, Toast.LENGTH_SHORT).show();
            }
        }
    }

    private String resolveAudioName(Uri audioUri) {
        String name = null;
        try (Cursor cursor = getContentResolver().query(
                audioUri,
                new String[]{OpenableColumns.DISPLAY_NAME},
                null,
                null,
                null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                int displayNameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (displayNameIndex >= 0) {
                    name = cursor.getString(displayNameIndex);
                }
            }
        }
        if (name == null || name.trim().isEmpty()) {
            name = audioUri.getLastPathSegment();
        }
        return name == null || name.trim().isEmpty()
                ? getString(R.string.audio_unknown_name)
                : name;
    }

    private void showProfile() {
        if (!validateForm()) {
            currentProfileText = "";
            copyButton.setEnabled(false);
            return;
        }

        currentProfileText = buildProfileText();
        resultText.setText(currentProfileText);
        copyButton.setEnabled(true);
        warningText.setText(R.string.profile_ready_message);
    }

    private boolean validateForm() {
        clearErrors();
        List<String> problems = new ArrayList<>();
        String fullName = getInput(nameInput);
        String group = getInput(groupInput);
        String phone = getInput(phoneInput);
        String email = getInput(emailInput);

        if (ProfileValidator.isBlank(fullName)) {
            nameLayout.setError(getString(R.string.error_required_name));
            problems.add(getString(R.string.error_required_name));
        }
        if (ProfileValidator.isBlank(group)) {
            groupLayout.setError(getString(R.string.error_required_group));
            problems.add(getString(R.string.error_required_group));
        }
        if (courseSpinner.getSelectedItemPosition() == 0) {
            problems.add(getString(R.string.error_required_course));
        }
        if (specialtySpinner.getSelectedItemPosition() == 0) {
            problems.add(getString(R.string.error_required_specialty));
        }
        if (ProfileValidator.isBlank(phone) && ProfileValidator.isBlank(email)) {
            phoneLayout.setError(getString(R.string.error_required_contact));
            emailLayout.setError(getString(R.string.error_required_contact));
            problems.add(getString(R.string.error_required_contact));
        }
        if (!ProfileValidator.isBlank(phone) && !ProfileValidator.isValidPhone(phone)) {
            phoneLayout.setError(getString(R.string.error_invalid_phone));
            problems.add(getString(R.string.error_invalid_phone));
        }
        if (!ProfileValidator.isBlank(email) && !ProfileValidator.isValidEmail(email)) {
            emailLayout.setError(getString(R.string.error_invalid_email));
            problems.add(getString(R.string.error_invalid_email));
        }

        if (!problems.isEmpty()) {
            warningText.setText(getString(R.string.form_problem_count, problems.size()));
            resultText.setText(R.string.profile_result_placeholder);
            return false;
        }
        return true;
    }

    private String buildProfileText() {
        String phone = getInput(phoneInput);
        String email = getInput(emailInput);
        String contact = phone + " | " + email;

        return "Студенттің цифрлық профилі\n\n"
                + "Аты-жөні: " + getInput(nameInput) + "\n"
                + "Тобы: " + selectedText(courseSpinner) + ", " + getInput(groupInput) + "\n"
                + "Мамандығы: " + selectedText(specialtySpinner) + "\n"
                + "Оқу формасы: " + selectedStudyForm() + "\n"
                + "Байланыс: " + contact + "\n\n"
                + "Медиа: " + selectedAudioName + "\n\n"
                + "Қабілеттері: " + selectedSkills() + "\n\n"
                + "Профиль сипаттамасы: " + getInput(aboutInput) + "\n\n"
                + "Жобалар: " + getInput(projectsInput) + "\n\n"
                + "Тәжірибе және жетістіктер: " + getInput(experienceInput);
    }

    private String selectedStudyForm() {
        int checkedId = studyFormGroup.getCheckedRadioButtonId();
        RadioButton radioButton = findViewById(checkedId);
        return radioButton == null ? getString(R.string.study_daytime) : radioButton.getText().toString();
    }

    private String selectedSkills() {
        List<String> skills = new ArrayList<>();
        for (int id : skillsGroup.getCheckedChipIds()) {
            Chip chip = findViewById(id);
            if (chip != null) {
                skills.add(chip.getText().toString());
            }
        }
        if (skills.isEmpty()) {
            return getString(R.string.no_skills_selected);
        }
        return joinWithComma(skills);
    }

    private String joinWithComma(List<String> values) {
        StringBuilder builder = new StringBuilder();
        for (int index = 0; index < values.size(); index++) {
            if (index > 0) {
                builder.append(", ");
            }
            builder.append(values.get(index));
        }
        return builder.toString();
    }

    private String selectedText(Spinner spinner) {
        Object selected = spinner.getSelectedItem();
        return selected == null ? "" : selected.toString();
    }

    private void copyProfile() {
        if (currentProfileText.isEmpty()) {
            return;
        }
        ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        clipboard.setPrimaryClip(ClipData.newPlainText("student_profile", currentProfileText));
        Toast.makeText(this, R.string.copied_message, Toast.LENGTH_SHORT).show();
    }

    private void updateCharacterCount() {
        int count = ProfileValidator.totalCharacterCount(
                getInput(nameInput),
                getInput(groupInput),
                getInput(phoneInput),
                getInput(emailInput),
                getInput(aboutInput)
        );
        characterCountText.setText(getString(R.string.character_count, count));
    }

    private void updateReadiness() {
        int score = ProfileValidator.readinessScore(
                getInput(nameInput),
                getInput(groupInput),
                getInput(phoneInput),
                getInput(emailInput),
                courseSpinner.getSelectedItemPosition(),
                specialtySpinner.getSelectedItemPosition(),
                skillsGroup.getCheckedChipIds().size()
        );
        readinessProgress.setProgress(score);
        readinessLabel.setText(getString(R.string.readiness_score, score));
    }

    private String getInput(TextInputEditText input) {
        return input.getText() == null ? "" : input.getText().toString().trim();
    }

    private boolean saveProfile() {
        try {
            org.json.JSONObject profile = new org.json.JSONObject()
                    .put("name", getInput(nameInput)).put("group", getInput(groupInput))
                    .put("phone", getInput(phoneInput)).put("email", getInput(emailInput))
                    .put("about", getInput(aboutInput)).put("projects", getInput(projectsInput))
                    .put("experience", getInput(experienceInput)).put("course", courseSpinner.getSelectedItemPosition())
                    .put("specialty", specialtySpinner.getSelectedItemPosition()).put("study", selectedStudyForm())
                    .put("audio", audioUriValue).put("audioName", selectedAudioName).put("photo", photoUriValue)
                    .put("text", currentProfileText).put("score", readinessProgress.getProgress());
            org.json.JSONArray skills = new org.json.JSONArray();
            for (int i = 0; i < skillsGroup.getChildCount(); i++) {
                Chip chip = (Chip) skillsGroup.getChildAt(i); if (chip.isChecked()) skills.put(chip.getText().toString());
            }
            profile.put("skills", skills); database.update("profile", profile); return true;
        } catch (Exception e) { Toast.makeText(this, "Сақтау мүмкін болмады", Toast.LENGTH_LONG).show(); return false; }
    }

    private void restoreProfile() {
        try {
            org.json.JSONObject user = database.user(); org.json.JSONObject p = user.getJSONObject("profile");
            if (p.length() == 0) {
                nameInput.setText(user.optString("name")); emailInput.setText(user.optString("email"));
                if (!user.optString("email").equalsIgnoreCase(getString(R.string.default_email))) {
                    groupInput.setText(""); phoneInput.setText(""); aboutInput.setText("");
                    courseSpinner.setSelection(0); specialtySpinner.setSelection(0); skillsGroup.clearCheck();
                }
                return;
            }
            nameInput.setText(p.optString("name")); groupInput.setText(p.optString("group"));
            phoneInput.setText(p.optString("phone")); emailInput.setText(p.optString("email"));
            aboutInput.setText(p.optString("about")); projectsInput.setText(p.optString("projects"));
            experienceInput.setText(p.optString("experience"));
            courseSpinner.setSelection(Math.max(0, Math.min(p.optInt("course"), courseSpinner.getCount() - 1)));
            specialtySpinner.setSelection(Math.max(0, Math.min(p.optInt("specialty"), specialtySpinner.getCount() - 1)));
            for (int i = 0; i < studyFormGroup.getChildCount(); i++) {
                RadioButton radio = (RadioButton) studyFormGroup.getChildAt(i);
                if (radio.getText().toString().equals(p.optString("study"))) radio.setChecked(true);
            }
            skillsGroup.clearCheck(); org.json.JSONArray skills = p.optJSONArray("skills");
            for (int i = 0; i < skillsGroup.getChildCount(); i++) {
                Chip chip = (Chip) skillsGroup.getChildAt(i);
                if (skills != null) for (int j = 0; j < skills.length(); j++) if (chip.getText().toString().equals(skills.optString(j))) chip.setChecked(true);
            }
            audioUriValue = p.optString("audio"); selectedAudioName = p.optString("audioName"); audioStatusText.setText(selectedAudioName);
            photoUriValue = p.optString("photo");
            if (!photoUriValue.isEmpty()) {
                try { avatarImage.setImageURI(Uri.parse(photoUriValue)); avatarImage.setScaleType(ImageView.ScaleType.CENTER_CROP); }
                catch (Exception e) { avatarImage.setImageResource(R.drawable.avatar_placeholder); }
            }
            currentProfileText = p.optString("text");
            if (!currentProfileText.isEmpty()) { resultText.setText(currentProfileText); copyButton.setEnabled(true); }
        } catch (Exception e) { Toast.makeText(this, "Профильді оқу мүмкін болмады", Toast.LENGTH_LONG).show(); }
    }

    @Override protected void onPause() {
        super.onPause();
        if (nameInput != null) {
            currentProfileText = getInput(nameInput).isEmpty() ? "" : buildProfileText();
            saveProfile();
        }
    }
}
