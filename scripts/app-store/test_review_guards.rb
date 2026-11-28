# Offline safety checks. No fastlane installation, Apple credentials, network,
# or lane execution is needed: only the Fastfile's safety helpers run.
module FastlaneCore
  module UI
    def self.user_error!(message)
      raise ArgumentError, message
    end
  end
end

module Spaceship
  class ConnectAPI
    class << self
      attr_accessor :relationship_response, :relationship_error, :relationship_request

      def get_build(**request)
        self.relationship_request = request
        raise relationship_error if relationship_error
        relationship_response
      end

      def get_app_store_review_detail(**request)
        self.relationship_request = request
        raise relationship_error if relationship_error
        relationship_response
      end
    end

    class ReviewSubmissionItem
      class << self
        attr_accessor :fixtures, :last_request

        def all(**request)
          self.last_request = request
          fixtures
        end
      end
    end
  end
end

$LOADED_FEATURES << "spaceship.rb"
def default_platform(*) = nil
def platform(*) = nil # Do not evaluate or execute any lane blocks.
load File.expand_path("fastlane/Fastfile", __dir__)

FakeSubmission = Struct.new(:id, :platform, :state, keyword_init: true)
FakeVersion = Struct.new(:id, :app_version_state, :app_store_state, keyword_init: true)
FakeItem = Struct.new(:app_store_version, :app_store_version_experiment, :app_store_product_page_version, :app_event, keyword_init: true)
FakeResponse = Struct.new(:status, :body, :models, :parse_calls, keyword_init: true) do
  def to_models
    self.parse_calls = parse_calls.to_i + 1
    raise "No data" if body["data"].nil? # Mirrors the pinned parser regression.
    models
  end
end
FakeApp = Struct.new(:id, :bundle_id, :submissions, keyword_init: true) do
  def get_review_submissions(filter:)
    raise "Expected iOS-scoped query" unless filter == { platform: "IOS" }
    submissions
  end
end

def fixture(version_state: "READY_FOR_REVIEW", submission_state: "READY_FOR_REVIEW", items: nil)
  target = FakeVersion.new(id: "target-version", app_version_state: version_state)
  submission = FakeSubmission.new(id: "existing-submission", platform: "IOS", state: submission_state)
  app = FakeApp.new(id: RecollectAppReview::APP_ID, bundle_id: RecollectAppReview::BUNDLE_ID, submissions: [submission])
  Spaceship::ConnectAPI::ReviewSubmissionItem.fixtures = items || [FakeItem.new(app_store_version: target)]
  [app, target, submission]
end

def assert_equal(expected, actual)
  raise "Expected #{expected.inspect}, received #{actual.inspect}" unless expected == actual
end

def assert_refused(fragment)
  begin
    yield
  rescue ArgumentError => error
    raise "Unexpected refusal: #{error.message}" unless error.message.include?(fragment)
    return
  end
  raise "Expected refusal containing #{fragment.inspect}"
end

checks = {
  "unselected draft build returns nil without invoking the null-unsafe parser" => lambda do
    response = FakeResponse.new(status: 200, body: { "data" => nil })
    Spaceship::ConnectAPI.relationship_error = nil
    Spaceship::ConnectAPI.relationship_response = response
    assert_equal(nil, RecollectAppReview.selected_build(FakeVersion.new(id: "new-draft")))
    assert_equal({ app_store_version_id: "new-draft" }, Spaceship::ConnectAPI.relationship_request)
    assert_equal(0, response.parse_calls.to_i)
  end,
  "missing review details return nil without invoking the null-unsafe parser" => lambda do
    response = FakeResponse.new(status: 200, body: { "data" => nil })
    Spaceship::ConnectAPI.relationship_response = response
    assert_equal(nil, RecollectAppReview.review_detail(FakeVersion.new(id: "new-draft")))
    assert_equal({ app_store_version_id: "new-draft", includes: "appStoreReviewAttachments" }, Spaceship::ConnectAPI.relationship_request)
    assert_equal(0, response.parse_calls.to_i)
  end,
  "existing selected build is parsed normally" => lambda do
    model = Object.new
    response = FakeResponse.new(status: 200, body: { "data" => { "id" => "exact-build" } }, models: [model])
    assert_equal(model, RecollectAppReview.optional_model(response))
    assert_equal(1, response.parse_calls)
  end,
  "absent data key cannot be treated as an unselected build" => lambda do
    response = FakeResponse.new(status: 200, body: {})
    assert_refused("Unexpected optional") { RecollectAppReview.optional_model(response) }
  end,
  "error response cannot be treated as an absent relationship" => lambda do
    response = FakeResponse.new(status: 403, body: { "data" => nil })
    assert_refused("Unexpected optional") { RecollectAppReview.optional_model(response) }
  end,
  "unexpected collection response cannot be treated as an absent relationship" => lambda do
    response = FakeResponse.new(status: 200, body: { "data" => [] })
    assert_refused("Unexpected optional") { RecollectAppReview.optional_model(response) }
  end,
  "network and API exceptions remain errors" => lambda do
    original = IOError.new("simulated transport failure")
    Spaceship::ConnectAPI.relationship_error = original
    begin
      RecollectAppReview.selected_build(FakeVersion.new(id: "new-draft"))
      raise "Expected transport exception"
    rescue IOError => error
      assert_equal(original, error)
    ensure
      Spaceship::ConnectAPI.relationship_error = nil
    end
  end,
  "fresh draft uses normal submission" => lambda do
    app, target, = fixture(version_state: "PREPARE_FOR_SUBMISSION")
    app.submissions = []
    assert_equal([:new, nil], RecollectAppReview.review_route(app, target))
  end,
  "empty existing submission is retained for deliver" => lambda do
    app, target, submission = fixture(version_state: "PREPARE_FOR_SUBMISSION", items: [])
    assert_equal([:new, submission], RecollectAppReview.review_route(app, target))
  end,
  "exact sole version resumes the same submission ID" => lambda do
    app, target, submission = fixture
    assert_equal([:resume, submission], RecollectAppReview.review_route(app, target))
    assert_equal("existing-submission", Spaceship::ConnectAPI::ReviewSubmissionItem.last_request.fetch(:review_submission_id))
    assert_equal("appStoreVersion,appStoreVersionExperiment,appCustomProductPageVersion,appEvent", Spaceship::ConnectAPI::ReviewSubmissionItem.last_request.fetch(:includes))
  end,
  "matching waiting states are already queued" => lambda do
    app, target, submission = fixture(version_state: "WAITING_FOR_REVIEW", submission_state: "WAITING_FOR_REVIEW")
    assert_equal([:queued, submission], RecollectAppReview.review_route(app, target))
  end,
  "matching in-review states are already queued" => lambda do
    app, target, submission = fixture(version_state: "IN_REVIEW", submission_state: "IN_REVIEW")
    assert_equal([:queued, submission], RecollectAppReview.review_route(app, target))
  end,
  "completed historical submissions do not block a fresh draft" => lambda do
    app, target, = fixture(version_state: "PREPARE_FOR_SUBMISSION", submission_state: "COMPLETE")
    assert_equal([:new, nil], RecollectAppReview.review_route(app, target))
  end,
  "another app is refused" => lambda do
    app, target, = fixture
    app.id = "another-app"
    assert_refused("different app") { RecollectAppReview.review_route(app, target) }
  end,
  "another bundle identifier is refused" => lambda do
    app, target, = fixture
    app.bundle_id = "another.bundle"
    assert_refused("different app") { RecollectAppReview.review_route(app, target) }
  end,
  "another platform is refused even if the API filter misbehaves" => lambda do
    app, target, submission = fixture
    submission.platform = "MAC_OS"
    assert_refused("platform") { RecollectAppReview.review_route(app, target) }
  end,
  "multiple active submissions are refused" => lambda do
    app, target, = fixture
    app.submissions << FakeSubmission.new(id: "another", platform: "IOS", state: "READY_FOR_REVIEW")
    assert_refused("Multiple active") { RecollectAppReview.review_route(app, target) }
  end,
  "ready version with no active submission is refused" => lambda do
    app, target, = fixture
    app.submissions = []
    assert_refused("no matching active") { RecollectAppReview.review_route(app, target) }
  end,
  "ready version with no review items is refused" => lambda do
    app, target, = fixture(items: [])
    assert_refused("only the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "additional review items are refused" => lambda do
    app, target, = fixture
    Spaceship::ConnectAPI::ReviewSubmissionItem.fixtures << FakeItem.new(app_store_version: target)
    assert_refused("only the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "different version in the sole review item is refused" => lambda do
    app, target, = fixture(items: [FakeItem.new(app_store_version: FakeVersion.new(id: "another-version"))])
    assert_refused("exclusively the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "version experiment content is refused" => lambda do
    app, target, = fixture
    Spaceship::ConnectAPI::ReviewSubmissionItem.fixtures.first.app_store_version_experiment = Object.new
    assert_refused("exclusively the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "custom product page content is refused" => lambda do
    app, target, = fixture
    Spaceship::ConnectAPI::ReviewSubmissionItem.fixtures.first.app_store_product_page_version = Object.new
    assert_refused("exclusively the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "app event content is refused" => lambda do
    app, target, = fixture
    Spaceship::ConnectAPI::ReviewSubmissionItem.fixtures.first.app_event = Object.new
    assert_refused("exclusively the exact target") { RecollectAppReview.review_route(app, target) }
  end,
  "unresolved review issues are not resubmitted automatically" => lambda do
    app, target, = fixture(submission_state: "UNRESOLVED_ISSUES")
    assert_refused("not safe to resume") { RecollectAppReview.review_route(app, target) }
  end,
  "waiting submission and ready version cannot report success" => lambda do
    app, target, = fixture(submission_state: "WAITING_FOR_REVIEW")
    assert_refused("states do not match") { RecollectAppReview.review_route(app, target) }
  end,
  "ready submission and mutable version cannot resume prematurely" => lambda do
    app, target, = fixture(version_state: "PREPARE_FOR_SUBMISSION")
    assert_refused("states do not match") { RecollectAppReview.review_route(app, target) }
  end
}

checks.each do |name, check|
  check.call
rescue StandardError => error
  abort "FAILED: #{name}: #{error.message}"
end
puts "#{checks.length} offline App Store review safety checks passed."
